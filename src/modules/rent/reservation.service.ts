import { Status } from '@modules/bicycle/bicycle.constants';
import Bicycle from '@modules/bicycle/entities/bicycle.entity';
import Device from '@modules/device/entities/device.entity';
import { NotificationService } from '@modules/notification/notification.service';
import User from '@modules/user/entities/user.entity';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { getRepository } from '@common/utils/legacy-repository';
import * as dayjs from 'dayjs';
import { I18nService } from 'nestjs-i18n';
import { Repository } from 'typeorm';
import {
  JOB_RESERVATION_EXPIRE,
  QUEUE_TRIP_JOBS,
} from '@shared/queue/queue.constants';
import { QueueService } from '@shared/queue/queue.service';
import Reservation, { ReservationStatus } from './entities/reservation.entity';
import { TripStateService } from './trip-state.service';

/**
 * Task 2.3 — user holds one LOCKED bicycle at a station for
 * RESERVATION_TTL_MINUTES (default 10) before walking up and unlocking
 * it. While the hold is ACTIVE nobody else can unlock the bicycle; the
 * holder unlocks through the normal startRent (the reservation becomes
 * CONVERTED and the expiry job is a no-op). When the hold expires the
 * BullMQ reservation-expire job releases the bicycle back to LOCKED and
 * notifies the user.
 *
 * Concurrency: every state write is a guarded (conditional) UPDATE —
 * reserve races are lost by the bicycle status claim, expiry is
 * idempotent (a reservation no longer ACTIVE is skipped), so BullMQ
 * retries are safe.
 */
@Injectable()
export class ReservationService {
  private readonly logger = new Logger(ReservationService.name);

  /** Hold duration in minutes (env-tunable, default 10). */
  private readonly ttlMinutes = Number(
    process.env.RESERVATION_TTL_MINUTES || 10,
  );

  constructor(
    @InjectRepository(Reservation)
    private reservationRepository: Repository<Reservation>,
    @InjectRepository(Bicycle)
    private bicycleRepository: Repository<Bicycle>,
    private readonly tripStateService: TripStateService,
    private readonly queueService: QueueService,
    private readonly notificationService: NotificationService,
    private readonly i18n: I18nService,
  ) {}

  /**
   * [POST - /bicycle/reserve] Hold a LOCKED bicycle for TTL minutes.
   * A user keeps at most one hold: an existing ACTIVE reservation is
   * auto-replaced (its bicycle is released, the row CANCELLED).
   */
  async reserve(
    bicycleId: number,
    user: User,
    lang: string,
  ): Promise<Reservation> {
    // 1. one reservation per user — release the previous hold first
    const current = await this.reservationRepository.findOne({
      where: { userId: user.id, status: ReservationStatus.ACTIVE },
    });
    if (current) {
      this.logger.log(
        `[reserve] user ${user.id} replaces active reservation ${current.id} (bicycle ${current.bicycleId})`,
      );
      // release first, then close — a crash between leaves a CLOSED hold
      // on an already-released bicycle, which expire/cancel idempotently
      // cleans up
      await this.bicycleRepository.update(
        { id: current.bicycleId, status: Status.RESERVED },
        { status: Status.LOCKED },
      );
      await this.reservationRepository.update(
        { id: current.id, status: ReservationStatus.ACTIVE },
        { status: ReservationStatus.CANCELLED },
      );
    }

    // 2. the bicycle must exist, be LOCKED at a station with a lock and
    // active — heartbeat/battery gates stay the unlock path's job
    const bicycle = await this.bicycleRepository.findOne({
      where: { id: bicycleId },
      relations: ['locks'],
    });
    if (!bicycle) {
      const message: string = await this.i18n.t('bicycle.notFound', { lang });
      throw new BadRequestException(message);
    }
    if (bicycle.status !== Status.LOCKED) {
      const message: string = await this.i18n.t('reservation.notReservable', {
        lang,
      });
      throw new BadRequestException(message);
    }
    if (!bicycle.isActive) {
      const message: string = await this.i18n.t('bicycle.notActive', { lang });
      throw new BadRequestException(message);
    }
    if (!bicycle.locks?.length) {
      const message: string = await this.i18n.t('bicycle.lockNotSetup', {
        lang,
      });
      throw new BadRequestException(message);
    }

    // 3. state machine + guarded claim: two users reserving the same
    // bicycle race on the conditional UPDATE — the loser gets 0 affected
    this.tripStateService.assertBicycleTransition(
      bicycle.status,
      Status.RESERVED,
    );
    const expiresAt = dayjs().add(this.ttlMinutes, 'minute').toDate();
    let saved: Reservation;
    await this.bicycleRepository.manager.transaction(
      async (transactionManager) => {
        const claim = await transactionManager
          .getRepository(Bicycle)
          .update(
            { id: bicycleId, status: Status.LOCKED },
            { status: Status.RESERVED },
          );
        if (!claim.affected) {
          const message: string = await this.i18n.t(
            'bicycle.rentingByOtherUser',
            { lang },
          );
          throw new BadRequestException(message);
        }

        saved = await transactionManager.getRepository(Reservation).save({
          userId: user.id,
          bicycleId,
          status: ReservationStatus.ACTIVE,
          expiresAt,
        });
      },
    );

    // 4. delayed release job (jobId dedupes; the processor re-checks the
    // reservation status at fire time so a converted hold is a no-op)
    await this.queueService.addJob(
      QUEUE_TRIP_JOBS,
      JOB_RESERVATION_EXPIRE,
      { reservationId: saved.id },
      {
        delay: this.ttlMinutes * 60 * 1000,
        jobId: `reservation-expire-${saved.id}`,
        removeOnComplete: true,
        attempts: 3,
        backoff: { type: 'exponential', delay: 30_000 },
      },
    );

    return saved;
  }

  /**
   * BullMQ reservation-expire processor. At-least-once + idempotent:
   * only a still-ACTIVE hold is released. Order matters for crash
   * safety — the bicycle is released FIRST (RESERVED → LOCKED, guarded)
   * and the hold EXPIRED second, so a crash between the two is repaired
   * by the job retry (a hold-first order could strand the bicycle in
   * RESERVED with the retry skipping it).
   */
  async expireReservation(reservationId: number): Promise<void> {
    const reservation = await this.reservationRepository.findOne({
      where: { id: reservationId },
    });
    if (!reservation) return;

    if (reservation.status !== ReservationStatus.ACTIVE) {
      this.logger.log(
        `[reservation-expire] reservation ${reservationId} skipped (status ${reservation.status})`,
      );
      return;
    }
    if (dayjs().isBefore(dayjs(reservation.expiresAt))) {
      // premature delivery (clock skew / manual requeue) — retry later
      throw new Error(
        `reservation ${reservationId} expires at ${reservation.expiresAt}, not yet due`,
      );
    }

    await this.bicycleRepository.update(
      { id: reservation.bicycleId, status: Status.RESERVED },
      { status: Status.LOCKED },
    );
    const expired = await this.reservationRepository.update(
      { id: reservationId, status: ReservationStatus.ACTIVE },
      { status: ReservationStatus.EXPIRED },
    );
    if (!expired.affected) return; // converted/cancelled in between

    this.logger.log(
      `[reservation-expire] reservation ${reservationId} expired, bicycle ${reservation.bicycleId} released`,
    );

    // best-effort FCM — an expiry already applied must never fail the job
    try {
      const userDevice = await getRepository(Device).find({
        where: { userId: reservation.userId },
        order: { id: 'DESC' },
      });
      if (userDevice.length) {
        await this.notificationService.sendNotiToMultipleDevice({
          token: userDevice.map((i) => i.fcmToken),
          payloadData: { type: 'RESERVATION_EXPIRED' },
          title: 'Thông báo giữ xe',
          body: 'Đã hết thời gian giữ xe. Xe đã được nhả lại cho người dùng khác. Vui lòng chọn xe khác hoặc thực hiện giữ xe lại.',
        });
      }
    } catch (error) {
      this.logger.error(
        `🛑️ ~ [reservation-expire] notice failed::: ${error?.message}`,
      );
    }
  }

  /**
   * [POST - /bicycle/reserve/:reservationId/cancel] The holder releases
   * the bicycle before the TTL. Guarded writes — a hold that was just
   * converted (owner unlocked concurrently) is left untouched.
   */
  async cancelOwn(
    reservationId: number,
    user: User,
    lang: string,
  ): Promise<Reservation> {
    const reservation = await this.reservationRepository.findOne({
      where: { id: reservationId, userId: user.id },
    });
    if (!reservation || reservation.status !== ReservationStatus.ACTIVE) {
      const message: string = await this.i18n.t('reservation.notFound', {
        lang,
      });
      throw new BadRequestException(message);
    }

    // release first (mirrors expireReservation's crash-safe order)
    await this.bicycleRepository.update(
      { id: reservation.bicycleId, status: Status.RESERVED },
      { status: Status.LOCKED },
    );
    await this.reservationRepository.update(
      { id: reservation.id, status: ReservationStatus.ACTIVE },
      { status: ReservationStatus.CANCELLED },
    );

    return this.reservationRepository.findOne({
      where: { id: reservationId },
    });
  }

  /**
   * startRent integration: when the holder unlocks, close the hold as
   * CONVERTED (the bicycle claim to PENDING_RENT is startRent's own CAS
   * which accepts RESERVED). Idempotent no-op when there is no hold.
   */
  async convertIfActiveForBicycle(
    bicycleId: number,
    userId: number,
  ): Promise<void> {
    await this.reservationRepository.update(
      {
        bicycleId,
        userId,
        status: ReservationStatus.ACTIVE,
      },
      { status: ReservationStatus.CONVERTED },
    );
  }
}
