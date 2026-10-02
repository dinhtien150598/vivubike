import { SYSTEM_CONFIG } from '@common/constants/system-config.constant';
import {
  getRepository,
  isLegacyDataSourceReady,
} from '@common/utils/legacy-repository';
import {
  BillAction,
  BillType,
  TransactionType,
} from '@modules/bill/bill.constant';
import Bill from '@modules/bill/entities/bill.entity';
import Device from '@modules/device/entities/device.entity';
import { NotificationService } from '@modules/notification/notification.service';
import { SystemConfig } from '@modules/system-config/entities/system-config.entity';
import { WalletService } from '@modules/user/wallet.service';
import { LockCommandService } from '@shared/lock-command/lock-command.service';
import {
  JOB_AUTO_CANCEL_SWEEP,
  JOB_AUTO_END_OVERTIME_SWEEP,
  JOB_OVERDAY_PENALTY_SWEEP,
  JOB_POSITION_INTERVAL_RESET,
  JOB_RESERVATION_EXPIRE,
  JOB_WARNING_END_RENT_15,
  JOB_WARNING_END_RENT_5,
  QUEUE_MAINTENANCE,
  QUEUE_TRIP_JOBS,
} from '@shared/queue/queue.constants';
import { QueueService } from '@shared/queue/queue.service';
import { ProcessRole, RUNTIME_ROLE } from '@shared/runtime/runtime.constants';
import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as dayjs from 'dayjs';
import { Job, Worker } from 'bullmq';
import { Brackets, MoreThanOrEqual, Repository } from 'typeorm';
import { I18nService } from 'nestjs-i18n';
import Rent from './entities/rent.entity';
import { RentStatus } from './rent.constant';
import { RentService } from './rent.service';
import { ReservationService } from './reservation.service';
import { computeRentDeadline, TripService } from './trip.service';

/** Task 1.2 — auto-cancel sweep cadence. */
const SWEEP_AUTO_CANCEL_INTERVAL_MS = 60_000;
/** Task 1.4 — auto-end-overtime sweep cadence. */
const SWEEP_AUTO_END_OVERTIME_INTERVAL_MS = 5 * 60_000;
/**
 * Redesign 2026-10-02 — sweep phạt quá ngày. Guard bill theo
 * (rent, ngày) nên quà dày chỉ tốn query; chọn giờ để khớp "phạt theo
 * đêm" của product.
 */
const SWEEP_OVERDAY_PENALTY_INTERVAL_MS = 3_600_000;
/** Task 1.3 — a lock without a heartbeat for this long is dead. */
const LOCK_DEAD_AFTER_MINUTES = 15;

/** Redesign 2026-10-02 — mức phạt quá ngày chưa trả xe (env ghi đè). */
const DEFAULT_OVERDAY_PENALTY_POINTS = 15_000;

/**
 * Phase-1 money protection: the BullMQ WORKER + sweeper fleet.
 *
 * - QUEUE_MAINTENANCE repeatable jobs drive the periodic sweeps:
 *     JOB_AUTO_CANCEL_SWEEP (tasks 1.2+1.3) — cancel stuck PENDING_RENTs
 *     (overdue or riding a dead lock); money behavior = cancelPendingRent's
 *     transaction, shared via TripService.systemCancelPendingRent.
 *     JOB_AUTO_END_OVERTIME_SWEEP (task 1.4) — end overtime trips;
 *     money behavior = manualEndRent's transaction, shared via
 *     TripService.systemEndOvertime.
 * - QUEUE_TRIP_JOBS one-shot delayed jobs (task 1.6, migrated from the
 *     in-memory JobRegister): JOB_WARNING_END_RENT and
 *     JOB_POSITION_INTERVAL_RESET.
 *
 * Workers only start when the process is a worker-capable role
 * (PROCESS_ROLE ∈ {all, worker}, injected as RUNTIME_ROLE — Task 3.2
 * keeps them out of api-only replicas) AND this deployment runs
 * background jobs (CRONJOB !== 'false') — same contract as
 * TaskModule/NoCronJobModule.
 */
@Injectable()
export class TripMaintenanceService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(TripMaintenanceService.name);
  private workers: Worker[] = [];

  constructor(
    private readonly queueService: QueueService,
    @Inject(RUNTIME_ROLE) private readonly runtimeRole: ProcessRole,
    @InjectRepository(Rent)
    private rentRepository: Repository<Rent>,
    private readonly rentService: RentService,
    private readonly tripService: TripService,
    private readonly walletService: WalletService,
    private readonly notificationService: NotificationService,
    private readonly i18n: I18nService,
    private readonly lockCommandService: LockCommandService,
    private readonly reservationService: ReservationService,
  ) {}

  /**
   * onApplicationBootstrap (NOT onModuleInit): workers must start only
   * after the legacy-DataSource bridge is ready. A BullMQ Worker
   * auto-starts consuming on construction, so constructing it mid-boot
   * let an OVERDUE repeatable job (queue downtime >= one sweep cadence)
   * run before DatabaseModule's bridge hook had fired — the first sweep
   * died with "Legacy DataSource not initialized" (seen on cold boots).
   * The startup is therefore deferred off this hook: the hook returns,
   * the remaining bootstrap hooks run, then beginMaintenance() starts
   * the consumers with everything wired. beginMaintenance additionally
   * waits (bounded) for the bridge probe as belt and braces.
   */
  onApplicationBootstrap(): void {
    // Task 3.2 — api-only replicas never own BullMQ workers: the
    // worker process (PROCESS_ROLE=worker) consumes these queues.
    if (this.runtimeRole === 'api') {
      this.logger.log(
        '[trip-maintenance] PROCESS_ROLE=api — BullMQ workers disabled (they run in the worker process)',
      );
      return;
    }
    if (process.env.CRONJOB === 'false') {
      this.logger.log(
        '[trip-maintenance] CRONJOB=false — workers disabled in this deployment',
      );
      return;
    }
    void this.beginMaintenance();
  }

  /** Deferred worker startup — runs after all bootstrap hooks. */
  private async beginMaintenance(): Promise<void> {
    try {
      // Wait out the legacy-DataSource bridge (bounded 5s — it is a
      // sync assignment in DatabaseModule's bootstrap hook, so this
      // normally does not loop at all).
      for (let i = 0; i < 50 && !isLegacyDataSourceReady(); i++) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      if (!isLegacyDataSourceReady()) {
        this.logger.error(
          '[trip-maintenance] legacy DataSource not ready after 5s — workers not started',
        );
        process.exit(1); // let the container supervisor retry the boot
      }

      this.startWorkers();

      // Idempotent on re-boot (stable repeat jobIds dedupe in BullMQ).
      await this.queueService.ensureRepeatable(
        QUEUE_MAINTENANCE,
        JOB_AUTO_CANCEL_SWEEP,
        SWEEP_AUTO_CANCEL_INTERVAL_MS,
      );
      await this.queueService.ensureRepeatable(
        QUEUE_MAINTENANCE,
        JOB_AUTO_END_OVERTIME_SWEEP,
        SWEEP_AUTO_END_OVERTIME_INTERVAL_MS,
      );
      await this.queueService.ensureRepeatable(
        QUEUE_MAINTENANCE,
        JOB_OVERDAY_PENALTY_SWEEP,
        SWEEP_OVERDAY_PENALTY_INTERVAL_MS,
      );
    } catch (error) {
      // Deferred off the hook, so a startup failure no longer fails
      // Nest boot — surface it loudly and let the supervisor restart.
      this.logger.error(
        `[trip-maintenance] worker startup failed: ${error?.message}`,
        error?.stack,
      );
      process.exit(1);
    }
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.all(this.workers.map((worker) => worker.close()));
    this.workers = [];
  }

  private startWorkers(): void {
    // Same redis config as QueueService (REDIS_HOST/PORT/PASSWORD envs).
    const connection = {
      host: process.env.REDIS_HOST,
      port: Number(process.env.REDIS_PORT) || 6379,
      password: process.env.REDIS_PASSWORD || undefined,
    };

    const maintenanceWorker = new Worker(
      QUEUE_MAINTENANCE,
      async (job: Job) => {
        try {
          switch (job.name) {
            case JOB_AUTO_CANCEL_SWEEP:
              return await this.sweepStuckRents();
            case JOB_AUTO_END_OVERTIME_SWEEP:
              return await this.sweepOvertime();
            case JOB_OVERDAY_PENALTY_SWEEP:
              return await this.sweepOverdayPenalty();
            default:
              this.logger.warn(
                `[${QUEUE_MAINTENANCE}] unknown job name: ${job.name}`,
              );
              return;
          }
        } catch (error) {
          this.logger.error(
            `[${QUEUE_MAINTENANCE}] job ${job.name}#${job.id} failed: ${error?.message}`,
            error?.stack,
          );
          throw error; // BullMQ marks it failed — the repeatable re-fires
        }
      },
      { connection, concurrency: 1, lockDuration: 120_000 },
    );

    const tripJobsWorker = new Worker(
      QUEUE_TRIP_JOBS,
      async (job: Job) => {
        try {
          switch (job.name) {
            case JOB_WARNING_END_RENT_15:
              return await this.tripService.processWarningEndRent(
                Number(job.data.userId),
                Number(job.data.rentId),
                15,
              );
            case JOB_WARNING_END_RENT_5:
              return await this.tripService.processWarningEndRent(
                Number(job.data.userId),
                Number(job.data.rentId),
                5,
              );
            case JOB_POSITION_INTERVAL_RESET:
              return await this.processPositionIntervalReset(job);
            case JOB_RESERVATION_EXPIRE:
              // Task 2.3 — release an expired reservation hold
              // (idempotent — a converted/cancelled hold is skipped)
              return await this.reservationService.expireReservation(
                Number(job.data.reservationId),
              );
            default:
              this.logger.warn(
                `[${QUEUE_TRIP_JOBS}] unknown job name: ${job.name}`,
              );
              return;
          }
        } catch (error) {
          this.logger.error(
            `[${QUEUE_TRIP_JOBS}] job ${job.name}#${job.id} failed: ${error?.message}`,
            error?.stack,
          );
          throw error; // BullMQ retry/backoff
        }
      },
      { connection, concurrency: 10 },
    );

    this.workers = [maintenanceWorker, tripJobsWorker];
    for (const worker of this.workers) {
      // without a listener a worker 'error' event would crash the process
      worker.on('error', (error) =>
        this.logger.error(`[worker ${worker.name}] ${error?.message}`),
      );
    }
    this.logger.log(
      '[trip-maintenance] workers started (trip-maintenance + trip-jobs)',
    );
  }

  /**
   * Tasks 1.2 + 1.3 — one query, two cancel reasons. Candidates are
   * PENDING_RENT rents that are either
   *  (a) older than minute_cancel_pending_rent (unlock never confirmed),
   *  (b) riding a lock offline for >15 min, or (c) riding a lock that
   * never sent a heartbeat at all. Money behavior is exactly the
   * user-facing cancelPendingRent transaction (refund ticket price +
   * CANCEL_PENDING_RENT bill + bicycle back to LOCKED), run through
   * TripService.systemCancelPendingRent.
   */
  async sweepStuckRents(): Promise<void> {
    const systemConfig = await getRepository(SystemConfig).findOne({
      where: {},
    });
    const minutesCancelPendingRent =
      systemConfig?.minute_cancel_pending_rent ||
      SYSTEM_CONFIG.minute_cancel_pending_rent;
    const overdueBefore = dayjs()
      .subtract(minutesCancelPendingRent, 'minute')
      .toDate();
    const heartbeatBefore = dayjs()
      .subtract(LOCK_DEAD_AFTER_MINUTES, 'minute')
      .toDate();

    const candidates: Rent[] = await this.rentRepository
      .createQueryBuilder('rent')
      .leftJoinAndSelect('rent.bicycle', 'bicycle')
      .leftJoinAndSelect('bicycle.locks', 'lock')
      .where('rent.status = :status', { status: RentStatus.PENDING_RENT })
      .andWhere(
        new Brackets((qb) => {
          qb.where('rent.startTime <= :overdueBefore', { overdueBefore })
            .orWhere('lock."lastHeartbeatSent" < :heartbeatBefore', {
              heartbeatBefore,
            })
            .orWhere('lock."lastHeartbeatSent" IS NULL');
        }),
      )
      .getMany();

    if (!candidates.length) return;
    this.logger.log(
      `[auto-cancel-sweep] ${candidates.length} stuck PENDING_RENT candidate(s)`,
    );

    for (const rent of candidates) {
      const lock = rent.bicycle?.locks?.[0];
      const heartbeatAt = lock?.lastHeartbeatSent
        ? dayjs(lock.lastHeartbeatSent)
        : null;
      const reason =
        !heartbeatAt || heartbeatAt.isBefore(heartbeatBefore)
          ? 'auto-cancel lock offline'
          : 'auto-cancel overdue';

      try {
        await this.tripService.systemCancelPendingRent(rent.id, reason);
      } catch (error) {
        // one bad rent must not block the rest of the sweep — the next
        // sweep picks it again (at-least-once)
        this.logger.error(
          `[auto-cancel-sweep] rent ${rent.id} (${reason}) failed: ${error?.message}`,
        );
      }
    }
  }

  /**
   * Task 1.4 — candidates are ACTIVE/TEMPORARY rents whose elapsed time
   * passed ticket.minutesForOriginalPrice + AUTO_END_OVERTIME_GRACE_MINUTES
   * (default 60). Money behavior is exactly the manualEndRent transaction
   * (actor = system), run through TripService.systemEndOvertime.
   */
  async sweepOvertime(): Promise<void> {
    const graceMinutes = Number(
      process.env.AUTO_END_OVERTIME_GRACE_MINUTES || 60,
    );

    const candidates: Rent[] = await this.rentRepository
      .createQueryBuilder('rent')
      .leftJoinAndSelect('rent.ticket', 'ticketUser')
      .leftJoinAndSelect('ticketUser.ticket', 'ticket')
      .leftJoinAndSelect('rent.bicycle', 'bicycle')
      .leftJoinAndSelect('bicycle.locks', 'lock')
      .where('rent.status IN (:...statuses)', {
        statuses: [RentStatus.ACTIVE, RentStatus.TEMPORARY],
      })
      .andWhere(
        `NOW() - rent.startTime > (ticket."minutesForOriginalPrice" + :graceMinutes) * interval '1 minute'`,
        { graceMinutes },
      )
      .getMany();

    if (!candidates.length) return;
    this.logger.log(
      `[auto-end-overtime-sweep] ${candidates.length} overtime candidate(s)`,
    );

    for (const rent of candidates) {
      try {
        await this.tripService.systemEndOvertime(rent.id);
      } catch (error) {
        this.logger.error(
          `[auto-end-overtime-sweep] rent ${rent.id} failed: ${error?.message}`,
        );
      }
    }
  }

  /**
   * Redesign 2026-10-02 — phạt QUÁ NGÀY chưa trả xe (+15.000 điểm, env
   * OVERDAY_PENALTY_POINTS ghi đè): mọi rent ACTIVE/TEMPORARY đã qua
   * deadline (computeRentDeadline — cùng công thức với job cảnh báo
   * 15'/5') mà CHƯA bị phạt trong hôm nay → Bill OVERDAY_PENALTY điểm
   * ÂM + adjust ví (user có thể âm → nợ, chặn unlock qua debt gate) +
   * FCM. KHÔNG tự kết thúc chuyến — product chỉ yêu cầu tính tiền.
   * Exactly-once theo ngày: guard tồn tại Bill OVERDAY_PENALTY của rent
   * với createdAt >= đầu hôm nay (giờ VN) → skip.
   */
  async sweepOverdayPenalty(): Promise<void> {
    const penaltyPoints =
      Number(process.env.OVERDAY_PENALTY_POINTS) ||
      DEFAULT_OVERDAY_PENALTY_POINTS;
    // đầu "hôm nay" giờ VN (app chạy TZ=UTC): neo (now + 7h) về đầu ngày
    // UTC rồi trừ 7h — cùng quy ước với ticket.service (endOfTodayVn);
    // startOf('day') − 7h kiểu cũ sai ngày trong khung 00:00–07:00 VN
    const startOfToday = dayjs()
      .add(7, 'hour')
      .startOf('day')
      .subtract(7, 'hour')
      .toDate();
    const now = dayjs();

    const actives: Rent[] = await this.rentRepository
      .createQueryBuilder('rent')
      .leftJoinAndSelect('rent.ticket', 'ticketUser')
      .leftJoinAndSelect('ticketUser.ticket', 'ticket')
      .leftJoinAndSelect('rent.stationStart', 'stationStart')
      .where('rent.status IN (:...statuses)', {
        statuses: [RentStatus.ACTIVE, RentStatus.TEMPORARY],
      })
      .getMany();

    const due = actives.filter((rent) => {
      try {
        return computeRentDeadline(rent).isBefore(now);
      } catch {
        return false;
      }
    });
    if (!due.length) return;
    this.logger.log(
      `[overday-penalty-sweep] ${due.length} rent(s) past deadline`,
    );

    for (const rent of due) {
      try {
        await this.applyOverdayPenalty(rent, penaltyPoints, startOfToday);
      } catch (error) {
        // một rent xấu không chặn phần còn lại — sweep sau nhặt lại
        this.logger.error(
          `[overday-penalty-sweep] rent ${rent.id} failed: ${error?.message}`,
        );
      }
    }
  }

  /** Án phạt cho 1 rent: guard bill theo ngày → tx (ví + bill) → FCM. */
  private async applyOverdayPenalty(
    rent: Rent,
    penaltyPoints: number,
    startOfToday: Date,
  ): Promise<void> {
    // exactly-once per (rent, ngày): đã có bill phạt hôm nay thì bỏ qua
    const alreadyToday = await getRepository(Bill).findOne({
      where: {
        action: BillAction.OVERDAY_PENALTY,
        rentId: rent.id,
        createdAt: MoreThanOrEqual(startOfToday),
      },
    });
    if (alreadyToday) return;

    await this.rentRepository.manager.transaction(
      async (transactionManager) => {
        await this.walletService.lockWallet(transactionManager, rent.userId);
        await this.walletService.adjust(transactionManager, rent.userId, {
          points: -penaltyPoints,
        });

        const nBill = new Bill();
        nBill.amount = -penaltyPoints;
        nBill.points = -penaltyPoints;
        nBill.action = BillAction.OVERDAY_PENALTY;
        nBill.userId = rent.userId;
        nBill.rentId = rent.id;
        nBill.type = BillType.BALANCE;
        nBill.transactionType = TransactionType.REVENUE;
        nBill.description = 'Phạt quá ngày chưa trả xe';
        await transactionManager.getRepository(Bill).save(nBill);
      },
    );

    this.logger.log(
      `[overday-penalty-sweep] rent ${rent.id} penalized -${penaltyPoints}`,
    );

    // FCM best-effort sau khi commit tiền
    try {
      const devices = await getRepository(Device).find({
        where: { userId: rent.userId },
        order: { id: 'DESC' },
      });
      if (devices.length) {
        await this.notificationService.sendNotiToMultipleDevice({
          token: devices.map((d) => d.fcmToken),
          payloadData: { type: 'OVERDAY_PENALTY', rentId: rent.id },
          title: 'ViVuBike — Phạt quá ngày',
          body: `Quá ngày chưa trả xe: +${penaltyPoints.toLocaleString(
            'vi-VN',
          )} điểm phạt. Vui lòng trả xe tại trạm gần nhất.`,
        });
      }
    } catch (error) {
      this.logger.error(
        `[overday-penalty-sweep] rent ${rent.id} notice failed: ${error?.message}`,
      );
    }
  }

  /**
   * JOB_POSITION_INTERVAL_RESET processor — resets a lock's GPS report
   * interval back to the given seconds (riding default 180).
   */
  private async processPositionIntervalReset(job: Job): Promise<void> {
    const imei = String(job.data.imei);
    const seconds = Number(job.data.seconds) || 180;

    const resp = await this.lockCommandService.positionInterval(imei, seconds);
    if (!resp.success) {
      throw new Error(
        `position-interval reset failed for IMEI ${imei}: ${resp.error}`,
      );
    }
  }
}
