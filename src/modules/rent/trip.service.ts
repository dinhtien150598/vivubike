import { getRepository } from '@common/utils/legacy-repository';
import { RABBITMQ_CLIENT } from '@shared/rabbitmq/rabbitmq.constants';
import { Status } from '@modules/bicycle/bicycle.constants';
import Bicycle from '@modules/bicycle/entities/bicycle.entity';
import {
  BillAction,
  BillType,
  TransactionType,
} from '@modules/bill/bill.constant';
import Bill from '@modules/bill/entities/bill.entity';
import { CouponUserStatus } from '@modules/coupon/coupon.constant';
import Coupon from '@modules/coupon/entities/coupon.entity';
import Device from '@modules/device/entities/device.entity';
import Lock from '@modules/lock/entities/lock.entity';
import { BATTERY_READY_TO_USE } from '@modules/lock/lock.constant';
import { NotificationService } from '@modules/notification/notification.service';
import Report from '@modules/report/entities/report.entity';
import { ReportService } from '@modules/report/report.service';
import Station from '@modules/station/entities/station.entity';
import { StationService } from '@modules/station/station.service';
import { SystemConfig } from '@modules/system-config/entities/system-config.entity';
import Ticket from '@modules/ticket/entities/ticket.entity';
import TicketUser from '@modules/ticket/entities/ticketUser.entity';
import { TicketStatus, TicketType } from '@modules/ticket/ticket.constant';
import { TicketService } from '@modules/ticket/ticket.service';
import Tracking from '@modules/tracking/entities/tracking.entity';
import Admin from '@modules/admin/entities/admin.entity';
import User from '@modules/user/entities/user.entity';
import { WalletService } from '@modules/user/wallet.service';
import {
  BadRequestException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { InjectRepository } from '@nestjs/typeorm';
import {
  getDistance,
  parseLatLngLocation,
  promiseDelay1s,
  promiseDelay2s,
} from '@common/utils/common';
import * as dayjs from 'dayjs';
import * as timezone from 'dayjs/plugin/timezone';
import * as utc from 'dayjs/plugin/utc';
import { pick, trim } from 'lodash';
import { I18nService } from 'nestjs-i18n';
import { EntityManager, In, Not, Repository } from 'typeorm';
import { getMessaging } from 'firebase-admin/messaging';
import { LockCommandService } from '@shared/lock-command/lock-command.service';
import { SocketGateway } from '@shared/socket/socket.gateway';
import { RedisService } from '@shared/redis/redis.service';
import {
  JOB_WARNING_END_RENT_15,
  JOB_WARNING_END_RENT_5,
  QUEUE_TRIP_JOBS,
} from '@shared/queue/queue.constants';
import { QueueService } from '@shared/queue/queue.service';
import { EndRentDto } from './dto/end-rent.dto';
import { ManualEndRentDto } from './dto/manual-end-rent.dto';
import { TemporaryUnlockBicycleDto } from './dto/tempo-unlock-bicycle.dto';
import { UnlockBicycleDto } from './dto/unlock-bicycle.dto';
import Reservation, { ReservationStatus } from './entities/reservation.entity';
import { RentTrace } from './entities/rent-trace.entity';
import Rent from './entities/rent.entity';
import {
  DEFAULT_RENTAL_END_HOUR,
  isWithinRentalHours,
  MIN_POINTS_TO_PAYMENT,
  PaymentStatus,
  REFERRAL_REWARD_POINTS,
  RentStatus,
  StateBicycle,
  StateRent,
  StateRentTrace,
  StatusRentTrace,
} from './rent.constant';
import { RentService } from './rent.service';
import { ReservationService } from './reservation.service';
import { TripStateService } from './trip-state.service';

dayjs.extend(utc);
dayjs.extend(timezone);

/**
 * Ticket-flow redesign 2026-10-02 — deadline trả xe của một chuyến =
 * min(giờ đóng cửa trạm HÔM NAY theo giờ VN — cùng quy ước mốc ngày với
 * calculateJourney/checkRentalTime, endTime của vé pass nếu có).
 * Không tính được mốc nào (closeTime thiếu/không parse được VÀ pass
 * không có endTime) → fallback = startTime + minutesForOriginalPrice.
 * Dùng chung cho job cảnh báo 15'/5' và sweep phạt quá ngày.
 */
export function computeRentDeadline(rent: {
  startTime: Date;
  stationStart?: Station | null;
  ticket?: TicketUser | null;
}): dayjs.Dayjs {
  const candidates: dayjs.Dayjs[] = [];

  const closeTime = rent.stationStart?.closeTime?.trim();
  const parsed = closeTime ? /^(\d{1,2}):(\d{2})$/.exec(closeTime) : null;
  if (parsed) {
    const hour = Number(parsed[1]);
    const minute = Number(parsed[2]);
    if (hour <= 23 && minute <= 59) {
      // giờ đóng cửa của NGÀY VN HIỆN TẠI — neo (now + 7h) về đầu ngày,
      // không dùng startOf('day') − 7h (sai ngày trong khung 00–07h VN)
      candidates.push(
        dayjs()
          .add(7, 'hour')
          .startOf('day')
          .subtract(7, 'hour')
          .add(hour, 'hour')
          .add(minute, 'minute'),
      );
    }
  }

  if (rent.ticket?.endTime) {
    candidates.push(dayjs(rent.ticket.endTime));
  }

  if (candidates.length) {
    return candidates.reduce((min, cur) => (cur.isBefore(min) ? cur : min));
  }

  const minutes = rent.ticket?.ticket?.minutesForOriginalPrice ?? 0;
  return dayjs(rent.startTime || undefined).add(minutes, 'minute');
}

/**
 * Owns the ENTIRE trip lifecycle: start rent (unlock), temporary unlock,
 * scan-QR pre-rent check, end rent, cancel/unlock pending rent, manual
 * (admin) end, the telemetry state machine and the warning-end-rent job.
 *
 * Every Rent.status / Bicycle.status write goes through TripStateService:
 * user-facing paths assert (illegal transition = 400), the telemetry
 * handler checks + skips with a warning (packets are at-least-once and
 * may arrive late — a stale packet must never resurrect a trip).
 */
@Injectable()
export class TripService {
  private readonly logger = new Logger(TripService.name);

  constructor(
    @InjectRepository(Rent)
    private rentRepository: Repository<Rent>,
    @InjectRepository(RentTrace)
    private rentTraceRepository: Repository<RentTrace>,
    @InjectRepository(Bicycle)
    private bicycleRepository: Repository<Bicycle>,
    @InjectRepository(Tracking)
    private trackingRepository: Repository<Tracking>,
    @InjectRepository(Reservation)
    private reservationRepository: Repository<Reservation>,
    private readonly i18n: I18nService,
    private readonly rentService: RentService,
    private readonly stationService: StationService,
    private readonly ticketService: TicketService,
    private readonly walletService: WalletService,
    private readonly notificationService: NotificationService,
    private readonly tripStateService: TripStateService,
    private readonly queueService: QueueService,
    private readonly reportService: ReportService,
    private readonly lockCommandService: LockCommandService,
    private readonly reservationService: ReservationService,
    private readonly socketGateway: SocketGateway,
    private readonly redisService: RedisService,
    @Inject(RABBITMQ_CLIENT)
    private client: ClientProxy,
  ) {}

  /**
   * Task 3.4 — best-effort realtime push to the rider's socket room
   * (`user:{id}`, joined at gateway connect via their JWT). Trip events
   * are notifications, never state: this must not be able to break the
   * telemetry / end-rent flow around it, so every failure is swallowed
   * (the gateway's emitToUser swallows the raw emit too) and only logged.
   */
  private emitTripSocket(
    userId: number,
    event: 'trip:state' | 'trip:ended',
    payload: Record<string, unknown>,
  ): void {
    try {
      this.socketGateway.emitToUser(userId, event, payload);
    } catch (error) {
      this.logger.warn(
        `[socket] ${event} to user ${userId} failed: ${error?.message}`,
      );
    }
  }

  private async createWithTransaction(
    entity: Rent,
    transactionManager: EntityManager,
  ): Promise<Rent> {
    return transactionManager.getRepository(Rent).save(entity);
  }

  private async setLocked(bicycle: Bicycle, transactionManager: EntityManager) {
    this.tripStateService.assertBicycleTransition(
      bicycle.status,
      Status.LOCKED,
    );
    return transactionManager
      .getRepository(Bicycle)
      .update({ id: bicycle.id }, { status: Status.LOCKED });
  }

  // ========lock package from database============
  /** Port of LockService.respUnlockLock via the shared LockCommandService. */
  private async respUnlockLock(IMEI: string): Promise<boolean> {
    let isUnlockSuccess = false;
    const unlockCommand = await this.lockCommandService.unlock(IMEI);
    if (!unlockCommand.success) {
      return isUnlockSuccess;
    }

    isUnlockSuccess = true;
    await promiseDelay2s();

    return isUnlockSuccess;
  }

  // [GET - /bicycle/scan/:code]
  async scanLockByCode(
    user: User,
    code: string,
    lang: string,
  ): Promise<Bicycle> {
    console.log('🚀️ ~ code', code);
    const lock = await getRepository(Lock).findOne({
      where: { code: trim(code) },
      relations: ['bicycle', 'bicycle.station'],
    });
    if (!lock) {
      const message: string = await this.i18n.t('lock.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    if (!lock?.isActive) {
      const message: string = await this.i18n.t('lock.notActive', {
        lang,
      });

      throw new BadRequestException(message);
    }

    const bicycle = lock.bicycle;
    if (!bicycle) {
      const message: string = await this.i18n.t('lock.notSetupBicycle', {
        lang,
      });

      throw new BadRequestException(message);
    }
    if (
      bicycle.status === Status.RENTAL ||
      bicycle.status === Status.PENDING_RENT ||
      bicycle.status === Status.TEMPORARY
    ) {
      const message: string = await this.i18n.t('bicycle.rentingByOtherUser', {
        lang,
      });

      throw new BadRequestException(message);
    }

    const isNewModel = lock.isNewModel;
    if (isNewModel) {
      this.logger.log(
        `Emit [position_interval_scan_qr] IMEI: [${lock.IMEI || ''}]`,
      );
      this.client.emit('position_interval_scan_qr', { IMEI: lock.IMEI || '' });

      /**
       * @TODO :turn on beacon scan lock (if lock in startion)
       */
      await this.lockCommandService.beaconSearchAgain(lock.IMEI);

      const diffTimeHeartBeatSent = dayjs().diff(
        dayjs(lock.lastHeartbeatSent).toDate(),
        'minute',
      );

      if (diffTimeHeartBeatSent > 15) {
        // Khóa không có kết nối/không hoạt động
        const message: string = await this.i18n.t('lock.noGPS', {
          lang,
        });

        throw new BadRequestException(message);
      }

      await promiseDelay1s();
    }

    return bicycle;
  }

  // [POST - /bicycle/unlock]
  /**
   * @WHAT :Mở khóa xe và thuê xe
   * @TODO :
   * - 1: Kiểm tra trạng thái xe (hoạt động, trong trạm, đã gán khóa, chưa thuê) và vé
   * - 2: Kiểm tra trạng thái khóa (có kết nối gps, hoạt động, % pin đạt yc, tọa độ khóa chính xác)
   * - 3: Thực hiện gọi lệnh mở khóa (giới hạn chờ 5s) và tạo hóa đơn thuê xe
   */
  async startRent(
    { bicycleId, ticketType, lat, long, couponCode }: UnlockBicycleDto,
    user: User,
    lang: string,
  ) {
    // Product rule (redesign 2026-10-02) — gate giờ thuê MỚI: chỉ mở
    // khóa trong khung 0:00 → RENTAL_END_HOUR (default 22h giờ VN).
    // Đứng TRƯỚC mọi check khác (trước cả gate nợ). Chuyến ĐANG ĐI qua
    // khung KHÔNG bị ép kết thúc — gate chỉ chặn unlock mới. Env đọc
    // TỪNG request (không cache lúc import); RENTAL_TIME_GATE=off để
    // tắt (e2e/CI chạy mọi giờ trong ngày).
    const rentalGateOn =
      (process.env.RENTAL_TIME_GATE ?? 'on').toLowerCase() !== 'off';
    if (rentalGateOn) {
      const endHour =
        Number(process.env.RENTAL_END_HOUR) || DEFAULT_RENTAL_END_HOUR;
      const hourVN = dayjs().add(7, 'hour').hour();
      if (!isWithinRentalHours(hourVN, endHour)) {
        throw new BadRequestException(
          await this.i18n.t('rent.outsideHours', { lang }),
        );
      }
    }

    const getUser = await getRepository(User).findOne({
      where: { id: user.id },
    });
    if (!getUser) throw new BadRequestException('User not found');

    // Bắt buộc định danh (KYC) trước khi thuê xe
    if (!getUser.isVerifyKyc) {
      throw new BadRequestException(
        await this.i18n.t('rent.start.kycRequired', { lang }),
      );
    }

    let bicycle = await this.bicycleRepository.findOne({
      where: { id: bicycleId },
      relations: ['station', 'locks'],
    });
    if (!bicycle) {
      const message: string = await this.i18n.t('bicycle.notFound', {
        lang,
      });
      throw new BadRequestException(message);
    }

    // Task 2.3 — the holder's own unlock converts their reservation
    // (no-op otherwise); a bicycle still held by ANOTHER user's ACTIVE
    // reservation cannot be unlocked.
    await this.reservationService.convertIfActiveForBicycle(
      bicycle.id,
      user.id,
    );
    if (bicycle.status === Status.RESERVED) {
      const activeReservation = await this.reservationRepository.findOne({
        where: { bicycleId: bicycle.id, status: ReservationStatus.ACTIVE },
      });
      if (activeReservation) {
        const message: string = await this.i18n.t('reservation.notYours', {
          lang,
        });
        throw new BadRequestException(message);
      }
    } else if (bicycle.status !== Status.LOCKED) {
      const message: string = await this.i18n.t('bicycle.rented', {
        lang,
      });
      throw new BadRequestException(message);
    }

    // xe không hoạt động
    if (!bicycle.isActive) {
      const message: string = await this.i18n.t('bicycle.notActive', {
        lang,
      });
      throw new BadRequestException(message);
    }
    // Xe chưa setup khóa
    const lock: Lock = bicycle.locks?.[0];
    if (!lock) {
      const message: string = await this.i18n.t('bicycle.lockNotSetup', {
        lang,
      });
      throw new BadRequestException(message);
    }
    // xe chưa setup trạm
    if (!bicycle?.station) {
      const message: string = await this.i18n.t('bicycle.notInStation', {
        lang,
      });
      throw new BadRequestException(message);
    }
    const station = bicycle.station;
    if (!lock.isLocked) {
      const message: string = await this.i18n.t('rent.start.lockOpen', {
        lang,
      });
      throw new BadRequestException(message);
    }
    const inRentalTime = await this.stationService.checkRentalTime(station);
    // Ngoài thời gian thuê
    if (!inRentalTime) {
      const message: string = await this.i18n.t('station.notInRentalTime', {
        lang,
      });
      throw new BadRequestException(message);
    }

    // Check thuê xe quá 5 lần hay chưa
    const isMaxRent = await this.rentService.checkMaxRent(user);
    if (isMaxRent) {
      const message: string = await this.i18n.t('bicycle.maxRent', {
        lang,
      });
      throw new BadRequestException(message);
    }

    let ticketUser: TicketUser;
    // Ticket-flow redesign 2026-10-02 — CẢ 3 loại vé đều là pass dùng
    // không giới hạn số chuyến trong cửa sổ hiệu lực:
    //  - MONTH/DAY: gắn rent vào pass ĐANG HIỆU LỰC của đúng loại; pass
    //    đã trả lúc mua nên unlock KHÔNG trừ thêm điểm. Không có pass →
    //    400 hướng dẫn mua.
    //  - BLOCK: có pass đang hiệu lực → dùng lại (không trừ, không tạo
    //    TicketUser mới); chưa có → KÍCH HOẠT tại chính unlock này
    //    (claim vé đã mua hoặc tạo mới) + trừ điểm + bill
    //    BUY_TICKET_BLOCK — đường coupon vẫn áp dụng lúc activation.
    let passReuse = false; // gắn pass có sẵn — PAY_RENT ticket_price = 0
    let blockActivation = false; // unlock này trả tiền kích hoạt vé BLOCK
    if (ticketType === TicketType.MONTH) {
      const activeMonthPass = await this.ticketService.findActivePass(
        getUser.id,
        TicketType.MONTH,
      );
      if (!activeMonthPass) {
        const message: string = await this.i18n.t('ticket.notFoundMonthPass', {
          lang,
        });
        throw new BadRequestException(message);
      }
      ticketUser = activeMonthPass;
      passReuse = true;
    } else if (ticketType === TicketType.DAY) {
      const activeDayPass = await this.ticketService.findActivePass(
        getUser.id,
        TicketType.DAY,
      );
      if (!activeDayPass) {
        const message: string = await this.i18n.t('ticket.notFoundTicketDay', {
          lang,
        });
        throw new BadRequestException(message);
      }
      ticketUser = activeDayPass;
      passReuse = true;
    } else if (ticketType === TicketType.BLOCK) {
      const activeBlockPass = await this.ticketService.findActivePass(
        getUser.id,
        TicketType.BLOCK,
      );
      if (activeBlockPass) {
        ticketUser = activeBlockPass;
        passReuse = true;
      } else {
        // kích hoạt tại unlock đầu tiên — resolve trong transaction dưới
        blockActivation = true;
      }
    }

    // Gate nợ chạy TRƯỚC các check IoT: user còn nợ phải thanh toán
    // đúng khoản nợ trước khi thuê (product rule 2026-10-02) — không
    // tốn một lệnh ping khóa nào cho user không đủ điều kiện.
    if (getUser.points < 0) {
      const pointRecharge = MIN_POINTS_TO_PAYMENT + Math.abs(getUser.points);
      const message: string = await this.i18n.t('rent.start.debtPoint', {
        lang,
        args: {
          points: pointRecharge,
          debt_point: Math.abs(getUser.points),
          min_point_rent: MIN_POINTS_TO_PAYMENT,
        },
      });

      // Task 2.2 — best-effort FCM; must not change the thrown 400
      await this.sendLowBalanceNotice(getUser.id);

      throw new BadRequestException(message);
    }

    const systemConfig = await getRepository(SystemConfig).findOne({
      where: {},
    });
    const diffTime = lock.lastHeartbeatSent
      ? dayjs().diff(dayjs(lock.lastHeartbeatSent).toDate(), 'minute')
      : 100;
    this.logger.debug('🚀️ ~ [unlock - lastHeartbeatSent]:::', {
      diffTime,
      lastHeartbeatSent: lock.lastHeartbeatSent,
    });

    if (diffTime > 15 || !lock.lat || !lock.long) {
      await this.lockCommandService.status(lock.IMEI);
      const message: string = await this.i18n.t('rent.lockNoResponse', {
        lang,
      });
      throw new BadRequestException(message);
    }

    const batteryPercent = lock.battery;
    if (batteryPercent < BATTERY_READY_TO_USE) {
      const message: string = await this.i18n.t('rent.lockLowBattery', {
        lang,
      });
      throw new BadRequestException(message);
    }

    const uPoint = getUser.points;
    {
      // Gate điểm chỉ áp cho lần unlock CÓ trừ tiền (kích hoạt vé
      // BLOCK). Unlock dùng lại pass đang hiệu lực không trừ điểm —
      // không chặn (ngữ nghĩa như vé MONTH).
      if (blockActivation && getUser.points < MIN_POINTS_TO_PAYMENT) {
        const pointRecharge = MIN_POINTS_TO_PAYMENT - getUser.points;
        const message: string = await this.i18n.t('rent.notEnoughPayment', {
          lang,
          args: {
            points: MIN_POINTS_TO_PAYMENT,
            user_point: Math.abs(getUser.points),
            point_recharge: pointRecharge,
          },
        });

        // Task 2.2 — same best-effort FCM on the BLOCK points gate
        await this.sendLowBalanceNotice(getUser.id);

        throw new BadRequestException(message);
      }
    }

    // Cập nhật trạng thái xe - đã thuê
    // Task 2.3 — the claim accepts LOCKED as before plus RESERVED (a
    // converted reservation hold); the guard unchanged for the rest
    this.tripStateService.assertBicycleTransition(
      bicycle.status,
      Status.PENDING_RENT,
    );
    const respUpdateBicycle = await this.bicycleRepository.update(
      {
        id: bicycleId,
        status: In([Status.LOCKED, Status.RESERVED]),
      },
      { status: Status.PENDING_RENT },
    );
    if (!respUpdateBicycle.affected) {
      const message: string = await this.i18n.t('bicycle.rentingByOtherUser', {
        lang,
      });
      throw new BadRequestException(message);
    }

    let distanceBetweenUserAndStation: number;
    let distanceBetweenLockAndStation: number;
    let distanceBetweenUserAndBicycle: number;

    const nRentTrace = new RentTrace();
    nRentTrace.bicycle_id = bicycle.id;
    nRentTrace.lock_id = lock.id;
    nRentTrace.IMEI = lock.IMEI;
    nRentTrace.lat_user = lat || null;
    nRentTrace.long_user = long || null;
    nRentTrace.user_id = getUser.id;
    nRentTrace.state = StateRentTrace.START_RENT;
    nRentTrace.start_time = dayjs().toDate();
    nRentTrace.lat_lock = lock.lat || null;
    nRentTrace.long_lock = lock.long || null;

    try {
      this.client.emit('position_interval_scan_qr', {
        IMEI: lock.IMEI,
      });

      const bicycleLocation = parseLatLngLocation(lock.lat, lock.long);
      const stationLocation = parseLatLngLocation(station.lat, station.long);
      distanceBetweenLockAndStation = getDistance(
        { lat: bicycleLocation.lat, long: bicycleLocation.long },
        { lat: stationLocation.lat, long: stationLocation.long },
      );

      if (lat && long) {
        const userLocation = parseLatLngLocation(lat, long);
        distanceBetweenUserAndBicycle = getDistance(
          { lat: userLocation.lat, long: userLocation.long },
          { lat: bicycleLocation.lat, long: bicycleLocation.long },
        );
        distanceBetweenUserAndStation = getDistance(
          { lat: userLocation.lat, long: userLocation.long },
          { lat: stationLocation.lat, long: stationLocation.long },
        );

        nRentTrace.distance =
          distanceBetweenUserAndStation === 0
            ? 0
            : (distanceBetweenUserAndStation ?? null);
        nRentTrace.distance_user_bicycle =
          distanceBetweenUserAndBicycle === 0
            ? 0
            : (distanceBetweenUserAndBicycle ?? null);
      }

      nRentTrace.distance_bicycle_station =
        distanceBetweenLockAndStation === 0
          ? 0
          : (distanceBetweenLockAndStation ?? null);

      const gLock = await getRepository(Lock).findOne({
        where: { id: lock.id },
      });

      const diffTimeBeacon = gLock.lastBeaconSent
        ? dayjs().diff(dayjs(gLock.lastBeaconSent).toDate(), 'minute')
        : 100;
      if (
        distanceBetweenLockAndStation >
          systemConfig.block_distance_bicycle_and_station &&
        diffTimeBeacon > 15
      ) {
        if (diffTimeBeacon > 15 && gLock.lastBeaconSent) {
          await this.lockCommandService.beaconSearchAgain(lock.IMEI);

          nRentTrace.message = 'Không tìm thấy gói tin beacon (<= 15p)';
          nRentTrace.status = StatusRentTrace.FAIL;

          const message: string = await this.i18n.t(
            'rent.lockNoRealtimeLocation',
          );
          throw new BadRequestException(message);
        }

        if (
          distanceBetweenLockAndStation >
          systemConfig.block_distance_bicycle_and_station
        ) {
          const message: string = await this.i18n.t(
            'rent.locationNotNearStation',
            {
              lang,
              args: {
                maxDistance: systemConfig.block_distance_bicycle_and_station,
                distanceBicycleAndStation: distanceBetweenLockAndStation,
              },
            },
          );
          nRentTrace.message = message;
          nRentTrace.status = StatusRentTrace.FAIL;

          throw new BadRequestException(message);
        }
      }

      let nRent: Rent;
      // Task 2.1 — BLOCK-only coupon redemption state (assigned inside the
      // transaction below; 0/undefined = no coupon redeemed)
      let redeemedCoupon: Coupon;
      let discount = 0;
      let finalPrice = 0;
      await this.bicycleRepository.manager
        .transaction(async (transactionManager: EntityManager) => {
          // Task 2.1 — coupon redemption, BLOCK path only (DAY tickets are
          // pre-paid passes). Validated BEFORE any money write and marked
          // USED inside this same transaction, so any later failure rolls
          // the redemption back and a rejected attempt never consumes it.
          if (ticketType === TicketType.BLOCK && trim(couponCode)) {
            const coupon = await transactionManager
              .getRepository(Coupon)
              .findOne({
                where: { code: trim(couponCode), user: { id: getUser.id } },
              });
            if (!coupon) {
              const message: string = await this.i18n.t('coupon.notFound', {
                lang,
              });
              throw new BadRequestException(message);
            }
            if (coupon.status !== CouponUserStatus.NOT_USED) {
              const message: string = await this.i18n.t('coupon.used', {
                lang,
              });
              throw new BadRequestException(message);
            }
            const now = dayjs();
            const inWindow =
              !now.isBefore(dayjs(coupon.startTime)) &&
              !now.isAfter(dayjs(coupon.endTime));
            if (!inWindow) {
              const message: string = await this.i18n.t('coupon.expired', {
                lang,
              });
              throw new BadRequestException(message);
            }

            // coupon.discount is a PERCENT (0-100, enforced by the
            // template DTO @Max(100)) — the charge can never go negative.
            const blockTicket = await transactionManager
              .getRepository(Ticket)
              .findOne({ where: { type: TicketType.BLOCK } });
            if (blockTicket) {
              discount = Math.max(
                0,
                Math.floor(
                  (blockTicket.price *
                    Math.min(100, Math.max(0, coupon.discount))) /
                    100,
                ),
              );
              finalPrice = Math.max(blockTicket.price - discount, 0);

              // conditional claim re-checks NOT_USED at write time, so two
              // concurrent unlocks cannot redeem the same coupon
              const claim = await transactionManager
                .getRepository(Coupon)
                .update(
                  { id: coupon.id, status: CouponUserStatus.NOT_USED },
                  { status: CouponUserStatus.USED },
                );
              if (!claim.affected) {
                const message: string = await this.i18n.t('coupon.used', {
                  lang,
                });
                throw new BadRequestException(message);
              }
              redeemedCoupon = coupon;
            }
          }

          // Ticket-flow redesign 2026-10-02 — chỉ lần KÍCH HOẠT vé BLOCK
          // mới tạo/điền TicketUser tại đây (claim vé đã mua hoặc tạo
          // mới + bill BUY_TICKET_BLOCK). Unlock dùng lại pass đang hiệu
          // lực (MONTH/DAY/BLOCK) KHÔNG đụng vào pass — không trừ, không
          // tạo mới.
          if (blockActivation) {
            ticketUser = await this.ticketService.activateBlockPass(
              getUser,
              transactionManager,
              redeemedCoupon ? finalPrice : undefined,
            );
            // Task 2.1 — charge the coupon-discounted price when redeemed
            const ticketPoint = redeemedCoupon
              ? finalPrice
              : ticketUser.ticket.price;
            // lock + atomic deduction (the old read happened far outside the tx)
            await this.walletService.lockWallet(transactionManager, getUser.id);
            await this.walletService.adjust(transactionManager, getUser.id, {
              points: -ticketPoint,
            });
          }

          /**
           * @TODO :Thực hiện tạo bản ghi thuê xe
           */
          const rentEntity = new Rent();
          rentEntity.bicycle = bicycle;
          rentEntity.stationStart = station;
          rentEntity.ticket = ticketUser;
          rentEntity.user = getUser;
          rentEntity.status = RentStatus.PENDING_RENT;
          rentEntity.paymentStatus = PaymentStatus.UNPAID;
          rentEntity.startTime = dayjs().toDate();

          nRent = await this.createWithTransaction(
            rentEntity,
            transactionManager,
          );

          nRentTrace.rent = nRent;

          // Tạo hóa đơn
          const nBill = new Bill();
          // Task 2.1 — with a redeemed coupon the trip base is the
          // discounted price actually charged (endRent totals build on it)
          // Ticket-flow redesign 2026-10-02 — chuyến dùng lại pass đang
          // hiệu lực (MONTH/DAY/BLOCK): phần trong hạn MIỄN PHÍ nên
          // ticket_price = 0 (tiền vé nằm trên bill mua/kích hoạt pass);
          // endRent chỉ cộng overtime vào bill này.
          nBill.ticket_price = passReuse
            ? 0
            : redeemedCoupon
              ? finalPrice
              : ticketUser.ticket.price || 0;
          nBill.action = BillAction.PAY_RENT;
          nBill.type = BillType.BALANCE;
          nBill.user = getUser;
          nBill.rent = nRent;
          await transactionManager.getRepository(Bill).save(nBill);
        })
        .catch(async (error) => {
          console.log('🛑️ ~ Errors [unlock]:::', error);
          nRentTrace.message = error?.message || null;
          throw error;
        });

      /**
       * @WHAT : check trạng thái khóa xe (mở hay đóng)
       * - nếu có gói tin mở khóa -> thực hiện update trạng thái thuê (ACTIVE), rentTrace
       * - nếu k có gói tin mở khóa -> thực hiện update rentTrace
       */
      let isUnlockSuccess = false;
      let isLockOpen = false;
      if (lock.isNewModel) {
        isUnlockSuccess = await this.respUnlockLock(lock.IMEI);
        const lockData = await getRepository(Lock).findOne({
          where: { id: lock.id },
        });
        if (!lockData.isLocked) {
          isLockOpen = true;
        }
      }

      if (isUnlockSuccess) {
        nRentTrace.status = StatusRentTrace.SUCCESS;
        nRentTrace.is_unlocked = true;
        nRentTrace.message = isLockOpen
          ? 'Mở khóa thành công'
          : 'Đang chờ bản tin khoá mở';

        // DB row is PENDING_RENT since the claim above; confirm → RENTAL / stay
        this.tripStateService.assertBicycleTransition(
          Status.PENDING_RENT,
          isLockOpen ? Status.RENTAL : Status.PENDING_RENT,
        );
        bicycle.status = isLockOpen ? Status.RENTAL : Status.PENDING_RENT;
        bicycle = await this.bicycleRepository.save(bicycle);

        this.tripStateService.assertTripTransition(
          RentStatus.PENDING_RENT,
          RentStatus.ACTIVE,
        );
        nRent.status = RentStatus.ACTIVE;
        if (isLockOpen) {
          nRent.unlock_success = true;
        }
        nRent = await this.rentRepository.save(nRent);
      }

      if (!isUnlockSuccess) {
        nRentTrace.is_unlocked = false;
        nRentTrace.message =
          'Thực hiện thuê xe thành công, chưa nhận bản tin mở khoá.';
        nRentTrace.status = StatusRentTrace.IN_PROGESS;

        // position interval for pending rent (scan qr)
        this.client.emit('position_interval_scan_qr', {
          IMEI: lock.IMEI,
        });
      }
      // queue check lock is open
      this.client.emit('check_lock_open_by_rent', {
        IMEI: lock.IMEI,
      });

      // Ticket-flow redesign 2026-10-02 — queue 2 cảnh báo 15'/5' trước
      // deadline chuyến: deadline = min(giờ đóng cửa trạm hôm nay,
      // endTime cửa sổ của vé pass), fallback startTime +
      // minutesForOriginalPrice (xem computeRentDeadline).
      const deadline = computeRentDeadline(nRent);
      this.client.emit('schedule_warning_end_rent', {
        userId: getUser.id,
        rentId: nRent.id,
        deadline: deadline.toISOString(),
      });

      const pickData = pick(nRent, [
        'id',
        'paymentStatus',
        'startTime',
        'totalRentMinutes',
        'status',
        'createdAt',
        'unlock_success',
        'unlocked_at',
      ]);

      return {
        ...pickData,
        // Trạng thái thật sau persist: PENDING_RENT khi khóa chưa xác nhận mở
        status: isUnlockSuccess ? RentStatus.ACTIVE : RentStatus.PENDING_RENT,
        stateRent: isUnlockSuccess ? StateRent.ACTIVE : StateRent.PENDING_RENT,
        stateBicycle: isUnlockSuccess ? 'Đang mở' : 'Đang thực hiện thuê',
        // Task 2.1 — coupon result for the FE (0 / null when none redeemed)
        discount,
        couponCode: redeemedCoupon ? redeemedCoupon.code : null,
      };
    } catch (error) {
      console.log('🛑️ ~ Errors [unLock]::::', error);
      // Chỉ hoàn tác claim của chính request này (PENDING_RENT → LOCKED),
      // không đè trạng thái mới hơn mà telemetry có thể đã ghi.
      await this.bicycleRepository.update(
        {
          id: bicycleId,
          status: Status.PENDING_RENT,
        },
        { status: Status.LOCKED },
      );
      if (error?.status === HttpStatus.BAD_REQUEST) {
        throw error;
      } else {
        throw new BadRequestException(error);
      }
    } finally {
      await this.rentTraceRepository.save(nRentTrace);
    }
  }

  /**
   * @TODO : mở khóa tạm xe
   */
  async temporaryUnlock(
    { bicycleId, lat, long, rentId }: TemporaryUnlockBicycleDto,
    user: User,
    lang: string,
  ) {
    const getUser = await getRepository(User).findOne({
      where: { id: user.id },
    });

    let queryBuilder = this.rentRepository
      .createQueryBuilder('rent')
      .leftJoinAndSelect('rent.user', 'user')
      .leftJoinAndSelect('rent.bicycle', 'bicycle')
      .leftJoinAndSelect('bicycle.locks', 'locks')
      .andWhere('user.id = :uId', { uId: user.id })
      .andWhere('bicycle.id = :bId', { bId: bicycleId })
      .andWhere('rent.status IN (:...rStatus)', {
        rStatus: [
          RentStatus.TEMPORARY,
          RentStatus.ACTIVE,
          RentStatus.PENDING_RENT,
        ],
      });
    if (rentId) {
      queryBuilder = queryBuilder.andWhere('rent.id = :rId', { rId: rentId });
    }

    const rent = await queryBuilder.getOne();
    const bicycle = rent?.bicycle;
    const lock: Lock = rent?.bicycle?.locks?.[0];
    if (!rent || !bicycle || !lock) {
      const message: string = await this.i18n.t('rent.notFound', {
        lang,
      });
      throw new BadRequestException(message);
    }

    if (!lock.isLocked || rent.status !== RentStatus.TEMPORARY) {
      const message: string = await this.i18n.t('lock.alreadyUnlockTemp', {
        lang,
      });
      throw new BadRequestException(message);
    }

    let timeCloseLock;
    if (lock.lastLockedTime) {
      timeCloseLock = dayjs(lock.lastLockedTime);
    } else {
      timeCloseLock = dayjs(rent.updatedAt);
    }
    const timeOpenLockAfter2M = dayjs(timeCloseLock).add(2, 'minute').toDate();
    const timeNow = dayjs().toDate();
    if (dayjs(timeNow).isBefore(timeOpenLockAfter2M)) {
      const diffTime = dayjs(timeOpenLockAfter2M).diff(timeNow, 'second');
      const minuteRemaining = Math.floor(diffTime / 60);
      const secondRemaining = diffTime - minuteRemaining * 60;
      const timeRemaining = `${minuteRemaining}p${secondRemaining}s`;
      const message: string = await this.i18n.t('lock.unlockAfter2Minutes', {
        lang,
        args: {
          remaningTime: timeRemaining,
        },
      });
      throw new BadRequestException(message);
    }

    const nRentTrace = new RentTrace();
    nRentTrace.user_id = user.id;
    nRentTrace.bicycle_id = bicycle.id;
    nRentTrace.rent_id = rent.id;
    nRentTrace.lock_id = lock.id;
    nRentTrace.IMEI = lock.IMEI;
    nRentTrace.lat_user = lat || null;
    nRentTrace.long_user = long || null;
    nRentTrace.state = StateRentTrace.UNLOCK_TEMP;
    nRentTrace.start_time = dayjs().toDate();
    nRentTrace.lat_lock = lock.lat;
    nRentTrace.long_lock = lock.long;

    let distanceBetweenUserAndBicycle: number;
    try {
      const isNewModel = lock.isNewModel;
      let unlockSuccess = false;
      if (isNewModel) {
        const batteryPercent = lock.battery;
        if (batteryPercent < BATTERY_READY_TO_USE) {
          // send noti
          const userDevice = await getRepository(Device).find({
            where: { userId: rent.userId },
            order: { id: 'DESC' },
          });
          if (userDevice.length) {
            const tokens = userDevice.map((i) => i.fcmToken);
            const title = `Thông báo trạng thái khóa xe`;
            const content = `Khóa xe: ${bicycle.name} pin đang yếu (<20%). Vui lòng sạc pin cho khóa hoặc để khóa ngoài trời.`;

            await this.notificationService.sendNoticeToUser({
              content,
              title,
              tokens,
              user: getUser,
            });
          }
        }

        const userLocation = parseLatLngLocation(lat, long);
        const bicycleLocation = parseLatLngLocation(lock.lat, lock.long);

        distanceBetweenUserAndBicycle = getDistance(
          { lat: userLocation.lat, long: userLocation.long },
          { lat: bicycleLocation.lat, long: bicycleLocation.long },
        );

        if (lat && long) {
          const userLocation = parseLatLngLocation(lat, long);
          distanceBetweenUserAndBicycle = getDistance(
            { lat: userLocation.lat, long: userLocation.long },
            { lat: bicycleLocation.lat, long: bicycleLocation.long },
          );
          nRentTrace.distance_user_bicycle =
            distanceBetweenUserAndBicycle === 0
              ? 0
              : (distanceBetweenUserAndBicycle ?? null);
        }

        /**
         * @TODO :thuc hien mo khoa xe
         */
        unlockSuccess = await this.respUnlockLock(lock.IMEI);
      }

      let isLockOpen = false;
      if (unlockSuccess) {
        const gLock = await getRepository(Lock).findOne({
          where: { id: lock.id },
        });
        if (gLock.isLocked) {
          this.client.emit('check_lock_open_by_temporary', {
            IMEI: lock.IMEI,
          });
        } else {
          isLockOpen = true;
        }
      }

      if (!unlockSuccess) {
        const message: string = await this.i18n.t('rent.lockCannotOpen', {
          lang,
        });
        nRentTrace.status = StatusRentTrace.IN_PROGESS;
        nRentTrace.is_unlocked = false;
        nRentTrace.message =
          'Thực hiện mở khoá tạm, không nhận được bản tin mở khoá.';

        this.client.emit('check_lock_open_by_temporary', {
          IMEI: lock.IMEI,
        });

        throw new BadRequestException(message);
      }

      nRentTrace.status = StatusRentTrace.SUCCESS;
      nRentTrace.message = isLockOpen
        ? 'Mở khoá tạm thành công'
        : 'Đang thực hiện mở khoá';

      this.tripStateService.assertTripTransition(
        rent.status,
        RentStatus.ACTIVE,
      );
      this.tripStateService.assertBicycleTransition(
        bicycle.status,
        Status.RENTAL,
      );

      await Promise.all([
        this.rentRepository.update(
          { id: rent.id },
          {
            status: RentStatus.ACTIVE,
          },
        ),
        this.bicycleRepository.update(
          { id: bicycle.id },
          { status: Status.RENTAL },
        ),
      ]);

      const pickData = pick(rent, [
        'id',
        'paymentStatus',
        'startTime',
        'totalRentMinutes',
        'status',
        'createdAt',
        'unlock_success',
        'unlocked_at',
      ]);

      return {
        ...pickData,
        status: RentStatus.ACTIVE,
        stateRent: StateRent.ACTIVE,
        stateBicycle: StateBicycle.UNLOCKED,
      };
    } catch (error) {
      console.log('🛑️ ~ Errors [unlockTemp]:::', error);
      if (error?.status === HttpStatus.BAD_REQUEST) {
        throw error;
      } else {
        throw new BadRequestException(error);
      }
    } finally {
      await this.rentTraceRepository.save(nRentTrace);
    }
  }

  /**
   * @TODO :Kết thúc chuyến đi
   * @returns
   */
  async endRent(
    { bicycleId, location, rentId, stationId }: EndRentDto,
    user: User,
    lang: string,
  ) {
    const { lat, long } = location;
    const getUser = await getRepository(User).findOne({
      where: { id: user.id },
      relations: ['devices'],
    });

    let queryBuilder = this.rentRepository
      .createQueryBuilder('rent')
      .leftJoinAndSelect('rent.user', 'user')
      .leftJoinAndSelect('rent.bicycle', 'bicycle')
      .leftJoinAndSelect('rent.stationStart', 'stationStart')
      .leftJoinAndSelect('rent.ticket', 'ticketUser')
      .leftJoinAndSelect('ticketUser.ticket', 'ticket')
      .leftJoinAndSelect('rent.bill', 'bill')
      .leftJoinAndSelect('bicycle.locks', 'locks')
      .andWhere('user.id = :uId', { uId: user.id })
      .andWhere('bicycle.id = :bId', { bId: bicycleId });
    if (rentId) {
      queryBuilder = queryBuilder.andWhere('rent.id = :rId', { rId: rentId });
    }

    const rent: Rent = await queryBuilder.orderBy('rent.id', 'DESC').getOne();
    if (!rent) {
      const message: string = await this.i18n.t('rent.notFound', { lang });
      throw new BadRequestException(message);
    }
    const bicycle = rent.bicycle;
    const lock: Lock = bicycle?.locks?.[0];
    const startStation = rent.stationStart;
    if (rent.status == RentStatus.COMPLETED) {
      const message: string = await this.i18n.t('rent.completed', {
        lang,
      });
      throw new BadRequestException(message);
    }
    if (rent.status !== RentStatus.TEMPORARY || !lock?.isLocked) {
      const message: string = await this.i18n.t('rent.closeLockBeforeEndRent', {
        lang,
      });
      throw new BadRequestException(message);
    }

    // rentTrace
    const nRentTrace = new RentTrace();
    nRentTrace.user_id = user.id;
    nRentTrace.bicycle_id = bicycle.id;
    nRentTrace.rent_id = rent.id;
    nRentTrace.lock_id = lock.id;
    nRentTrace.IMEI = lock.IMEI;
    nRentTrace.lat_user = lat;
    nRentTrace.long_user = long;
    nRentTrace.state = StateRentTrace.END_RENT;
    nRentTrace.start_time = dayjs().toDate();

    // lấy trạm gần nhất theo vị trí user
    let stationEnd: Station;
    if (stationId) {
      stationEnd = await getRepository(Station).findOne({
        where: { id: stationId },
      });
      if (!stationEnd) {
        const message: string = await this.i18n.t(
          'rent.returnLocationNotValid',
          {
            lang,
          },
        );
        nRentTrace.status = StatusRentTrace.FAIL;
        nRentTrace.message = message;
        await this.rentTraceRepository.save(nRentTrace);

        throw new BadRequestException(message);
      }
    } else {
      const listStation = await this.stationService.nearest(lat, long, 0.2);
      const gStationEndId = listStation[0]?.id || listStation[0]?.stationId;
      if (!gStationEndId) {
        const message: string = await this.i18n.t(
          'rent.returnLocationNotValid',
          {
            lang,
          },
        );
        nRentTrace.status = StatusRentTrace.FAIL;
        nRentTrace.message = message;
        await this.rentTraceRepository.save(nRentTrace);

        throw new BadRequestException(message);
      }
      stationEnd = await getRepository(Station).findOne({
        where: { id: gStationEndId },
      });
    }

    this.tripStateService.assertTripTransition(
      rent.status,
      RentStatus.PENDING_RETURN,
    );
    const respUpdateRent = await this.rentRepository.update(
      {
        id: rent.id,
        status: RentStatus.TEMPORARY,
      },
      {
        status: RentStatus.PENDING_RETURN,
      },
    );
    if (!respUpdateRent.affected) {
      const message: string = await this.i18n.t('rent.endRent.processing', {
        lang,
      });
      throw new BadRequestException(message);
    }

    const isNewModel = lock.isNewModel;
    let distanceBetweenUserAndStation: number;
    let distanceBetweenLockAndStation: number;
    let distanceBetweenUserAndBicycle: number;
    let latLockData = lock.lat;
    let longLockData = lock.long;

    try {
      if (isNewModel) {
        await this.lockCommandService.beaconSearchAgain(lock.IMEI);
        // position interval for end rent
        this.logger.log(
          `Emit [position_interval_endrent] IMEI: [${lock.IMEI || ''}]`,
        );
        this.client.emit('position_interval_endrent', {
          IMEI: lock.IMEI || '',
        });

        const systemConfig = await getRepository(SystemConfig).findOne({
          where: {},
        });
        let bicycleLocation = parseLatLngLocation(latLockData, longLockData);
        const stationLocation = parseLatLngLocation(
          stationEnd.lat,
          stationEnd.long,
        );

        let isContinue = false;
        for (let i = 0; i < 5; i++) {
          const gLock = await getRepository(Lock).findOne({
            where: { id: lock.id },
          });
          latLockData = gLock.lat;
          longLockData = gLock.long;
          bicycleLocation = parseLatLngLocation(latLockData, longLockData);
          distanceBetweenLockAndStation = getDistance(
            { lat: bicycleLocation.lat, long: bicycleLocation.long },
            { lat: stationLocation.lat, long: stationLocation.long },
          );
          const diffTimeBeaconSent = gLock.lastBeaconSent
            ? dayjs().diff(dayjs(gLock.lastBeaconSent).toDate(), 'minute')
            : 100;

          if (
            diffTimeBeaconSent <= 15 ||
            distanceBetweenLockAndStation <=
              systemConfig.block_distance_bicycle_and_station
          ) {
            isContinue = true;
            break;
          }

          await promiseDelay1s();
        }

        // tính khoảng cách vị trí
        distanceBetweenLockAndStation = getDistance(
          { lat: bicycleLocation.lat, long: bicycleLocation.long },
          { lat: stationLocation.lat, long: stationLocation.long },
        );
        nRentTrace.distance_bicycle_station =
          distanceBetweenLockAndStation === 0
            ? 0
            : distanceBetweenLockAndStation || null;
        nRentTrace.lat_lock = latLockData;
        nRentTrace.long_lock = longLockData;

        if (lat && long) {
          const userLocation = parseLatLngLocation(lat, long);
          distanceBetweenUserAndBicycle = getDistance(
            { lat: userLocation.lat, long: userLocation.long },
            { lat: bicycleLocation.lat, long: bicycleLocation.long },
          );
          distanceBetweenUserAndStation = getDistance(
            { lat: userLocation.lat, long: userLocation.long },
            { lat: stationLocation.lat, long: stationLocation.long },
          );

          nRentTrace.distance =
            distanceBetweenUserAndStation === 0
              ? 0
              : distanceBetweenUserAndStation || null;
          nRentTrace.distance_user_bicycle =
            distanceBetweenUserAndBicycle === 0
              ? 0
              : distanceBetweenUserAndBicycle || null;
        }

        if (!isContinue) {
          const message: string = await this.i18n.t(
            'rent.returnBicycleNotNearStation',
            {
              lang,
              args: {
                maxDistance: systemConfig.block_distance_bicycle_and_station,
                stationName: stationEnd.name,
                distanceBicycleAndStation: distanceBetweenLockAndStation,
              },
            },
          );
          nRentTrace.status = StatusRentTrace.FAIL;
          nRentTrace.message = message;

          throw new BadRequestException(message);
        }
      }

      // tính toán tiền thuê xe, cập nhật thuê xe, users
      const respCalculate = this.rentService.calculateJourney(rent, stationEnd);
      const { overTimePrice, firstOT, totalMinutesGo, totalMinutesAllow } =
        respCalculate;
      const ticketUser: TicketUser = rent.ticket;
      console.log('🚀️ ~ respCalculate', respCalculate);

      const userPoint = getUser.points - overTimePrice;
      const userDevice = getUser.devices;
      const promises = [];

      let logReport = false;
      if (userPoint < 0) {
        logReport = true;

        nRentTrace.message = 'Nguời dùng nợ điểm';
        nRentTrace.status = StatusRentTrace.IN_PROGESS;
        await this.rentTraceRepository.save(nRentTrace);

        logReport = true;

        // send noti
        if (userDevice.length) {
          const title = `Thông báo chuyến đi`;
          const content = `Bạn đã thuê xe quá giờ và bị nợ điểm, vui lòng nạp thêm điểm để có thể thực hiện thuê lần tiếp theo. Điểm đi quá giờ: ${overTimePrice}, điểm bạn đang nợ: ${userPoint}.`;

          const payloadJson = JSON.stringify({});

          promises.push(
            getMessaging().sendEachForMulticast({
              tokens: userDevice.map((i) => i.fcmToken),
              notification: {
                title: title,
                body: content,
              },
              data: {
                payload: payloadJson,
              },
              apns: {
                payload: {
                  aps: {
                    badge: 1,
                    sound: 'default',
                  },
                },
              },
            }),
          );
        }
      }

      const result = await this.rentRepository.manager
        .transaction(async (transactionManager: EntityManager) => {
          await this.ticketService.setEndTime(ticketUser, transactionManager);
          await this.setLocked(bicycle, transactionManager);
          await this.stationService.updateParking(
            bicycle,
            startStation,
            stationEnd,
            transactionManager,
          );

          // lock + atomic overTime deduction (was read-modify-write)
          await this.walletService.lockWallet(transactionManager, user.id);
          const afterWallet = await this.walletService.adjust(
            transactionManager,
            user.id,
            {
              points: -overTimePrice,
            },
          );

          const bill = rent.bill.filter(
            (b) => b.action === BillAction.PAY_RENT,
          )[0];
          const totalPoint = bill.ticket_price + overTimePrice;
          await transactionManager.getRepository(Bill).update(
            {
              id: bill.id,
            },
            {
              points: totalPoint, // tổng tiền
              amount: overTimePrice, // số điểm đi quá giờ
              debtPoint:
                afterWallet.points < 0 ? Math.abs(afterWallet.points) : 0, // điểm user nợ
            },
          );

          this.tripStateService.assertTripTransition(
            RentStatus.PENDING_RETURN,
            RentStatus.COMPLETED,
          );
          const returnTime = dayjs().toDate();
          await transactionManager.getRepository(Rent).update(
            {
              id: rent.id,
            },
            {
              stationEnd: stationEnd,
              paymentStatus: PaymentStatus.PAID,
              returnTime: returnTime,
              points: totalPoint,
              totalRentMinutes: totalMinutesGo,
              status: RentStatus.COMPLETED,
            },
          );

          nRentTrace.message = 'Trả xe thành công';
          nRentTrace.status = StatusRentTrace.SUCCESS;

          if (logReport) {
            await transactionManager
              .getRepository(Report)
              .delete({ rentId: rent.id });

            await this.reportService.handleCreate(
              {
                rentId: rent.id,
                user: getUser,
                overTime: firstOT,
              },
              transactionManager,
            );
          }

          if (userDevice.length) {
            const title = `Thông báo chuyến đi`;
            const content = `Bạn đã trả xe thành công! Tổng điểm chuyến đi: ${totalPoint}, số điểm đi quá giờ: ${overTimePrice}. Điểm hiện tại của bạn: ${afterWallet.points}. Cảm ơn bạn đã sử dụng dịch vụ của chúng tôi.`;

            const payloadJson = JSON.stringify({});

            promises.push(
              getMessaging().sendEachForMulticast({
                tokens: userDevice.map((i) => i.fcmToken),
                notification: {
                  title: title,
                  body: content,
                },
                data: {
                  payload: payloadJson,
                },
                apns: {
                  payload: {
                    aps: {
                      badge: 1,
                      sound: 'default',
                    },
                  },
                },
              }),
            );
          }

          return {
            ...rent,
            overTimePrice,
            firstOT,
            totalMinutesGo,
            totalMinutesAllow,
            status: RentStatus.COMPLETED,
            bicycle: {
              ...bicycle,
              status: Status.LOCKED,
            },
            stationEnd,
            returnTime: returnTime,
          };
        })
        .catch(async (error) => {
          nRentTrace.status = StatusRentTrace.FAIL;
          nRentTrace.message = error?.message || null;
          throw error;
        });

      if (promises.length) {
        try {
          await Promise.all(promises);
        } catch (error) {
          console.log('🛑️ ~ Errors sendNoti EndRent:::', error);
        }
      }

      // Task 3.4 — realtime trip end cho room user:{id}. Same total as
      // the bill write inside the tx (ticket_price + overtime); the tx
      // only mutates points/amount/debtPoint on that bill row.
      const payRentBill = rent.bill.filter(
        (b) => b.action === BillAction.PAY_RENT,
      )[0];
      this.emitTripSocket(user.id, 'trip:ended', {
        rentId: rent.id,
        status: RentStatus.COMPLETED,
        totalPoints: (payRentBill?.ticket_price ?? 0) + overTimePrice,
      });

      // chuyến đã đóng — gỡ cả 2 job cảnh báo 15'/5' (best-effort)
      await this.cancelWarningJobs(rent.id);

      // Roadmap 2.4 — thưởng giới thiệu khi đây là chuyến COMPLETED đầu
      // tiên của user. Chạy SAU khi tx tiền chuyến đi đã commit; lỗi
      // thưởng không được làm hỏng response endRent đã thành công.
      await this.maybeRewardReferral(getUser, rent);

      return result;
    } catch (error) {
      this.logger.error(error);
      console.log('🛑️ ~ Errors [endRent]:::', error);
      // Hoàn tác đúng claim của request này (PENDING_RETURN → TEMPORARY),
      // không đè trạng thái mới hơn. Đây là self-undo của claim trên,
      // không phải transition nghiệp vụ nên không đi qua state machine.
      await this.rentRepository.update(
        {
          id: rent.id,
          status: RentStatus.PENDING_RETURN,
        },
        {
          status: RentStatus.TEMPORARY,
        },
      );

      throw error;
    } finally {
      await this.rentTraceRepository.save(nRentTrace);
    }
  }

  // TODO(next): manual-end moves to an admin controller — `adminUser` becomes
  // a real Admin principal from @GetAdmin instead of a cast customer.
  // (The param is not named `admin`: that identifier is the firebase-admin
  // namespace in this file.)
  async manualEndRent(
    adminUser: Admin,
    rentId: number,
    payload: ManualEndRentDto,
    lang: string,
  ) {
    const { stationEndId } = payload;

    const existRent = await this.rentRepository
      .createQueryBuilder('rent')
      .leftJoinAndSelect('rent.user', 'user')
      .leftJoinAndSelect('rent.bill', 'bill')
      .leftJoinAndSelect('rent.bicycle', 'bicycle')
      .leftJoinAndSelect('bicycle.locks', 'locks')
      .leftJoinAndSelect('rent.ticket', 'ticketUser')
      .leftJoinAndSelect('ticketUser.ticket', 'ticket')
      .leftJoinAndSelect('rent.stationStart', 'stationStart')
      .leftJoinAndSelect('user.devices', 'deivces')
      .andWhere('rent.id = :rId', { rId: rentId })
      .getOne();
    if (!existRent) {
      const message: string = await this.i18n.t('rent.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    if (existRent.status === RentStatus.COMPLETED) {
      throw new BadRequestException('Chuyến đi đã kết thúc.');
    }
    if (existRent.status === RentStatus.CANCELLED) {
      throw new BadRequestException('Chuyến đi đã huỷ bỏ.');
    }

    const existStationEnd = await getRepository(Station).findOne({
      where: { id: stationEndId },
      relations: ['bicycles'],
    });
    if (!existStationEnd) {
      const message: string = await this.i18n.t('station.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    this.tripStateService.assertTripTransition(
      existRent.status,
      RentStatus.COMPLETED,
    );

    const respCalculate = this.rentService.calculateJourney(
      existRent,
      existStationEnd,
    );
    const { price, overTimePrice, firstOT, totalMinutesGo } = respCalculate;

    const getUser = existRent.user;

    const userDevice = getUser.devices;
    const promises = [];

    const result = await this.rentRepository.manager
      .transaction(async (transactionManager: EntityManager) => {
        // lock + atomic overTime deduction (was read-modify-write)
        await this.walletService.lockWallet(transactionManager, getUser.id);
        const afterWallet = await this.walletService.adjust(
          transactionManager,
          getUser.id,
          {
            points: -overTimePrice,
          },
        );

        const bill = existRent.bill.filter(
          (b) => b.action === BillAction.PAY_RENT,
        )[0];
        const totalPoint = bill.ticket_price + overTimePrice;
        // update status rent
        await transactionManager.getRepository(Rent).update(
          {
            id: rentId,
          },
          {
            stationEndId: stationEndId,
            returnTime: dayjs().toDate(),
            totalRentMinutes: totalMinutesGo,
            points: totalPoint,
            status: RentStatus.COMPLETED,
            updatedById: adminUser.id,
          },
        );

        // update bill
        await transactionManager.getRepository(Bill).update(
          {
            id: bill.id,
          },
          {
            points: totalPoint,
            amount: overTimePrice,
            debtPoint:
              afterWallet.points < 0 ? Math.abs(afterWallet.points) : 0,
          },
        );

        // Ghi vết kết thúc chuyến đi bởi quản trị
        const manualLock = existRent.bicycle?.locks?.[0];
        const nRentTrace = new RentTrace();
        nRentTrace.state = StateRentTrace.END_RENT;
        nRentTrace.status = StatusRentTrace.SUCCESS;
        nRentTrace.message = 'Kết thúc chuyến đi bởi quản trị';
        nRentTrace.user_id = getUser.id;
        nRentTrace.bicycle_id = existRent.bicycle?.id;
        nRentTrace.rent_id = existRent.id;
        nRentTrace.lock_id = manualLock?.id;
        nRentTrace.IMEI = manualLock?.IMEI;
        nRentTrace.start_time = dayjs().toDate();
        await transactionManager.getRepository(RentTrace).save(nRentTrace);

        if (afterWallet.points < 0) {
          await transactionManager.getRepository(Report).delete({
            rentId: existRent.id,
          });

          await this.reportService.handleCreate(
            {
              rentId: existRent.id,
              user: getUser,
              overTime: firstOT,
            },
            transactionManager,
          );
        }

        // ticket user
        const ticketUser = existRent.ticket;
        await this.ticketService.setEndTime(ticketUser, transactionManager);

        // bicycle
        const bicycle = existRent.bicycle;
        await this.setLocked(bicycle, transactionManager);

        // station
        const startStation = existRent.stationStart;
        await this.stationService.updateParking(
          bicycle,
          startStation,
          existStationEnd,
          transactionManager,
        );

        if (userDevice.length) {
          const title = `Thông báo chuyến đi`;
          const content = `Bạn đã trả xe thành công! Tổng điểm chuyến đi: ${totalPoint}, số điểm đi quá giờ: ${overTimePrice}. Điểm hiện tại của bạn: ${afterWallet.points}. Cảm ơn bạn đã sử dụng dịch vụ của chúng tôi.`;

          const payloadJson = JSON.stringify({});

          promises.push(
            getMessaging().sendEachForMulticast({
              tokens: userDevice.map((i) => i.fcmToken),
              notification: {
                title: title,
                body: content,
              },
              data: {
                payload: payloadJson,
              },
              apns: {
                payload: {
                  aps: {
                    badge: 1,
                    sound: 'default',
                  },
                },
              },
            }),
          );
        }

        return true;
      })
      .catch(async (err) => {
        console.log('🛑️ ~ Errors ', err);
        if (err?.status === HttpStatus.BAD_REQUEST) {
          throw err;
        } else {
          const message: string = await this.i18n.t('rent.errorEndRent', {
            lang,
          });

          throw new BadRequestException(message);
        }
      });

    if (promises.length) {
      await Promise.all(promises);
    }

    // Task 3.4 — an admin-ended trip must reach the rider's app too:
    // same terminal event shape as endRent (beyond the original task
    // list, added for consistency — see report).
    const manualPayRentBill = existRent.bill.filter(
      (b) => b.action === BillAction.PAY_RENT,
    )[0];
    this.emitTripSocket(getUser.id, 'trip:ended', {
      rentId: rentId,
      status: RentStatus.COMPLETED,
      totalPoints: (manualPayRentBill?.ticket_price ?? 0) + overTimePrice,
    });

    // chuyến đã đóng — gỡ cả 2 job cảnh báo 15'/5' (best-effort)
    await this.cancelWarningJobs(rentId);

    return result;
  }

  /**
   * Task 1.4 — sweeper entry (TripMaintenanceService). Mirrors
   * manualEndRent's transaction with actor = system (updatedById null).
   * Deliberately does NOT require the lock to report closed: an
   * overtime trip must end (and be charged) even when the lock is
   * stuck open — the bicycle is forced back to LOCKED through the
   * state machine. At-least-once: a trip that moved on is skipped.
   */
  async systemEndOvertime(rentId: number): Promise<boolean> {
    const existRent = await this.rentRepository
      .createQueryBuilder('rent')
      .leftJoinAndSelect('rent.user', 'user')
      .leftJoinAndSelect('rent.bill', 'bill')
      .leftJoinAndSelect('rent.bicycle', 'bicycle')
      .leftJoinAndSelect('bicycle.locks', 'locks')
      .leftJoinAndSelect('rent.ticket', 'ticketUser')
      .leftJoinAndSelect('ticketUser.ticket', 'ticket')
      .leftJoinAndSelect('rent.stationStart', 'stationStart')
      .leftJoinAndSelect('user.devices', 'devices')
      .andWhere('rent.id = :rId', { rId: rentId })
      .getOne();
    if (!existRent) return false;

    // Only trips still riding are auto-ended. PENDING_RETURN means the
    // user's own end-rent is in flight — let it finish (it retries via
    // the sweeper if that attempt fails).
    if (
      existRent.status !== RentStatus.ACTIVE &&
      existRent.status !== RentStatus.TEMPORARY
    ) {
      this.logger.log(
        `[systemEndOvertime] rent ${rentId} skipped (status ${existRent.status})`,
      );
      return false;
    }

    // nearest station to the lock's last known position (endRent radius)
    const systemLock = existRent.bicycle?.locks?.[0];
    const listStation = await this.stationService.nearest(
      systemLock?.lat ?? 0,
      systemLock?.long ?? 0,
      0.2,
    );
    const gStationEndId = listStation[0]?.id || listStation[0]?.stationId;
    if (!gStationEndId) {
      // no station near the lock — retry on a later sweep instead of
      // inventing a return station
      this.logger.warn(
        `[systemEndOvertime] rent ${rentId} skipped (no station near lock position)`,
      );
      return false;
    }
    const existStationEnd = await getRepository(Station).findOne({
      where: { id: gStationEndId },
    });
    if (!existStationEnd) return false;

    this.tripStateService.assertTripTransition(
      existRent.status,
      RentStatus.COMPLETED,
    );

    const respCalculate = this.rentService.calculateJourney(
      existRent,
      existStationEnd,
    );
    const { overTimePrice, firstOT, totalMinutesGo } = respCalculate;

    const getUser = existRent.user;

    const userDevice = getUser.devices;
    const promises = [];

    await this.rentRepository.manager.transaction(
      async (transactionManager: EntityManager) => {
        // lock + atomic overTime deduction (overdraft flows into debt
        // semantics exactly like manualEndRent)
        await this.walletService.lockWallet(transactionManager, getUser.id);
        const afterWallet = await this.walletService.adjust(
          transactionManager,
          getUser.id,
          {
            points: -overTimePrice,
          },
        );

        const bill = existRent.bill.filter(
          (b) => b.action === BillAction.PAY_RENT,
        )[0];
        const totalPoint = bill.ticket_price + overTimePrice;
        // update status rent (actor = system)
        await transactionManager.getRepository(Rent).update(
          {
            id: rentId,
          },
          {
            stationEndId: existStationEnd.id,
            returnTime: dayjs().toDate(),
            totalRentMinutes: totalMinutesGo,
            points: totalPoint,
            status: RentStatus.COMPLETED,
            updatedById: null,
          },
        );

        // update bill
        await transactionManager.getRepository(Bill).update(
          {
            id: bill.id,
          },
          {
            points: totalPoint,
            amount: overTimePrice,
            debtPoint:
              afterWallet.points < 0 ? Math.abs(afterWallet.points) : 0,
          },
        );

        // Ghi vết kết thúc chuyến đi tự động (quá giờ)
        const nRentTrace = new RentTrace();
        nRentTrace.state = StateRentTrace.END_RENT;
        nRentTrace.status = StatusRentTrace.SUCCESS;
        nRentTrace.message = 'Tự động kết thúc chuyến đi (quá giờ)';
        nRentTrace.user_id = getUser.id;
        nRentTrace.bicycle_id = existRent.bicycle?.id;
        nRentTrace.rent_id = existRent.id;
        nRentTrace.lock_id = systemLock?.id;
        nRentTrace.IMEI = systemLock?.IMEI;
        nRentTrace.start_time = dayjs().toDate();
        await transactionManager.getRepository(RentTrace).save(nRentTrace);

        if (afterWallet.points < 0) {
          await transactionManager.getRepository(Report).delete({
            rentId: existRent.id,
          });

          await this.reportService.handleCreate(
            {
              rentId: existRent.id,
              user: getUser,
              overTime: firstOT,
            },
            transactionManager,
          );
        }

        // ticket user
        const ticketUser = existRent.ticket;
        await this.ticketService.setEndTime(ticketUser, transactionManager);

        // bicycle (guarded — lock stuck open must not block the end)
        const bicycle = existRent.bicycle;
        await this.setLocked(bicycle, transactionManager);

        // station
        const startStation = existRent.stationStart;
        await this.stationService.updateParking(
          bicycle,
          startStation,
          existStationEnd,
          transactionManager,
        );

        if (userDevice.length) {
          const title = `Thông báo chuyến đi`;
          const content = `Chuyến đi đã tự kết thúc do quá thời gian thuê vé. Tổng điểm chuyến đi: ${totalPoint}, số điểm đi quá giờ: ${overTimePrice}. Điểm hiện tại của bạn: ${afterWallet.points}.`;

          const payloadJson = JSON.stringify({});

          promises.push(
            getMessaging().sendEachForMulticast({
              tokens: userDevice.map((i) => i.fcmToken),
              notification: {
                title: title,
                body: content,
              },
              data: {
                payload: payloadJson,
              },
              apns: {
                payload: {
                  aps: {
                    badge: 1,
                    sound: 'default',
                  },
                },
              },
            }),
          );
        }
      },
    );

    if (promises.length) {
      try {
        await Promise.all(promises);
      } catch (error) {
        this.logger.error(
          `🛑️ ~ Errors sendNoti systemEndOvertime::: ${error?.message}`,
        );
      }
    }

    // Task 3.4 — the overtime sweeper ended the trip server-side; the
    // rider's app learns it in realtime instead of on the next poll.
    const systemPayRentBill = existRent.bill.filter(
      (b) => b.action === BillAction.PAY_RENT,
    )[0];
    this.emitTripSocket(getUser.id, 'trip:ended', {
      rentId: rentId,
      status: RentStatus.COMPLETED,
      totalPoints: (systemPayRentBill?.ticket_price ?? 0) + overTimePrice,
    });

    // chuyến đã đóng — gỡ cả 2 job cảnh báo 15'/5' (best-effort)
    await this.cancelWarningJobs(rentId);

    return true;
  }

  async unlockPendingRent(rentId: number, user: User, lang: string) {
    try {
      const rent = await this.rentRepository.findOne({
        where: { id: rentId, userId: user.id },
        relations: ['bicycle', 'bicycle.locks'],
      });
      if (!rent) {
        const message: string = await this.i18n.t('rent.notFound', {
          lang,
        });
        throw new BadRequestException(message);
      }

      if (rent.status === RentStatus.PENDING_RENT) {
        const lock = rent.bicycle.locks[0];
        // gọi mở khoá xe
        await this.lockCommandService.unlock(lock.IMEI);

        // max time: 15s
        let isUnlockSuccess = false;
        for (let i = 0; i < 15; i++) {
          await promiseDelay1s();
          const gLock = await getRepository(Lock).findOne({
            where: { IMEI: lock.IMEI },
          });
          if (!gLock.isLocked) {
            isUnlockSuccess = true;
            break;
          }
        }

        if (!isUnlockSuccess) {
          const message: string = await this.i18n.t(
            'rent.unlockPendingRent.fail',
            {
              lang,
            },
          );
          throw new BadRequestException(message);
        }

        return true;
      } else {
        const message: string = await this.i18n.t('rent.unlockPendingRent', {
          lang,
        });
        throw new BadRequestException(message);
      }
    } catch (error) {
      if (error?.status === HttpStatus.BAD_REQUEST) {
        throw error;
      } else {
        throw new BadRequestException(error);
      }
    }
  }

  async cancelPendingRent(rentId: number, user: User, lang: string) {
    try {
      const rent = await this.rentRepository.findOne({
        where: { id: rentId, userId: user.id },
        relations: [
          'bicycle',
          'bicycle.locks',
          'ticket',
          'ticket.ticket',
          'user',
        ],
      });
      if (!rent) {
        const message: string = await this.i18n.t('rent.notFound', {
          lang,
        });
        throw new BadRequestException(message);
      }

      if (rent.status === RentStatus.CANCELLED) {
        throw new BadRequestException('Chuyến đi đã huỷ!');
      }

      if (rent.status === RentStatus.PENDING_RENT) {
        const systemConfig = await getRepository(SystemConfig).findOne({
          where: {},
        });
        const diffTime = dayjs().diff(dayjs(rent.startTime).toDate(), 'minute');
        if (diffTime > systemConfig.minute_cancel_pending_rent) {
          const message: string = await this.i18n.t(
            'rent.cancelPendingRent.fail',
            {
              lang,
            },
          );
          throw new BadRequestException(message);
        } else {
          await this.rentRepository.manager.transaction(
            async (transactionManager: EntityManager) => {
              await this.cancelPendingTx(
                transactionManager,
                rent,
                'Huỷ chuyến bởi người dùng',
              );
            },
          );

          // Task 3.4 — terminal event after COMMIT (never inside the
          // tx: a rollback must not leave a phantom "ended" on the FE).
          // Cancelled trips charge 0 points; refunds ride the
          // CANCEL_PENDING_RENT bill, not this event.
          this.emitTripSocket(user.id, 'trip:ended', {
            rentId: rent.id,
            status: RentStatus.CANCELLED,
            totalPoints: 0,
          });

          // chuyến đã đóng — gỡ cả 2 job cảnh báo 15'/5' (best-effort)
          await this.cancelWarningJobs(rent.id);

          return true;
        }
      } else {
        const message: string = await this.i18n.t('rent.cancelPendingRent', {
          lang,
        });
        throw new BadRequestException(message);
      }
    } catch (error) {
      if (error?.status === HttpStatus.BAD_REQUEST) {
        throw error;
      } else {
        throw new BadRequestException(error);
      }
    }
  }

  /**
   * Shared money body of cancelPendingRent (user path) and
   * systemCancelPendingRent (Phase-1 sweeper): refund with a
   * CANCEL_PENDING_RENT bill, rent → CANCELLED, guarded bicycle
   * PENDING_RENT → LOCKED.
   *
   * Refund rules dưới model pass đa chuyến (redesign 2026-10-02):
   *  - DAY/MONTH: KHÔNG hoàn điểm và KHÔNG đụng vào pass — pass còn
   *    hiệu lực dùng tiếp được (reset NOT_USED kiểu cũ sẽ phá cửa sổ
   *    của vé ngày vừa mua).
   *  - BLOCK: chỉ hoàn paidPrice + huỷ pass khi chuyến này là người
   *    dùng DUY NHẤT của pass (tức nó là lần kích hoạt vừa trừ tiền và
   *    chưa có chuyến nào khác gắn vào pass). Chuyến chia sẻ pass với
   *    các chuyến khác → hoàn 0, pass giữ nguyên — nếu không sẽ tạo
   *    vòng unlock → cancel → hoàn tiền vô hạn trên một pass đang chạy.
   * `reason` is bookkeeping only — it never changes the amounts.
   */
  private async cancelPendingTx(
    transactionManager: EntityManager,
    rent: Rent,
    reason: string,
  ): Promise<void> {
    const ticketUser = rent.ticket;
    const gUser = rent.user;

    let refundAmount = 0;
    let cancelBlockPass = false;
    if (ticketUser.ticket.type === TicketType.BLOCK) {
      const liveOthers = await transactionManager.getRepository(Rent).count({
        where: {
          ticketId: ticketUser.id,
          id: Not(rent.id),
          status: Not(RentStatus.CANCELLED),
        },
      });
      if (liveOthers === 0) {
        cancelBlockPass = true;
        // hoàn đúng số điểm ĐÃ TRỪ lúc kích hoạt (đã trừ coupon nếu có)
        refundAmount = Number(ticketUser.paidPrice ?? ticketUser.ticket.price);
      }
    }

    const nBill = new Bill();
    nBill.amount = refundAmount;
    nBill.points = refundAmount;
    nBill.action = BillAction.CANCEL_PENDING_RENT;
    nBill.userId = gUser.id;
    nBill.rentId = rent.id;
    nBill.transactionType = TransactionType.REVENUE;
    nBill.ticket_price = refundAmount;
    await transactionManager.getRepository(Bill).save(nBill);

    this.tripStateService.assertTripTransition(
      rent.status,
      RentStatus.CANCELLED,
    );
    await transactionManager
      .getRepository(Rent)
      .update({ id: rent.id }, { status: RentStatus.CANCELLED });

    // Xe chưa rời trạm: hoàn tác claim PENDING_RENT → LOCKED
    // (chỉ khi row vẫn đang ở trạng thái claim của chuyến này)
    this.tripStateService.assertBicycleTransition(
      Status.PENDING_RENT,
      Status.LOCKED,
    );
    await transactionManager.getRepository(Bicycle).update(
      {
        id: rent.bicycle.id,
        status: Status.PENDING_RENT,
      },
      { status: Status.LOCKED },
    );

    // lock + atomic refund credit (was read-modify-write)
    if (refundAmount > 0) {
      await this.walletService.lockWallet(transactionManager, gUser.id);
      await this.walletService.adjust(transactionManager, gUser.id, {
        points: refundAmount,
      });
    }

    // update ticket user — chỉ huỷ pass BLOCK khi đây là lần kích hoạt
    // duy nhất; DAY/MONTH pass giữ nguyên (còn giá trị sử dụng)
    if (cancelBlockPass) {
      ticketUser.status = TicketStatus.CANCELLED;
      await transactionManager.getRepository(TicketUser).save(ticketUser);
    }

    this.logger.log(
      `[cancelPendingRent] rent ${rent.id} cancelled (${reason})`,
    );
  }

  /**
   * Task 1.2/1.3 — sweeper entry (TripMaintenanceService). Same money
   * behavior as the user-facing cancelPendingRent via the shared
   * cancelPendingTx, without the user guards: the sweeper only calls it
   * for rents it saw in PENDING_RENT and the trip transition assert
   * inside the tx re-validates at write time (at-least-once — a rent
   * that moved on is skipped, not cancelled).
   */
  async systemCancelPendingRent(
    rentId: number,
    reason: string,
  ): Promise<boolean> {
    const rent = await this.rentRepository.findOne({
      where: { id: rentId },
      relations: [
        'bicycle',
        'bicycle.locks',
        'ticket',
        'ticket.ticket',
        'user',
        'user.devices',
      ],
    });
    if (!rent) return false;

    if (rent.status !== RentStatus.PENDING_RENT) {
      this.logger.log(
        `[systemCancelPendingRent] rent ${rentId} skipped (status ${rent.status})`,
      );
      return false;
    }

    const amount = rent.ticket.ticket.price;
    const gUser = rent.user;

    await this.rentRepository.manager.transaction(
      async (transactionManager: EntityManager) => {
        await this.cancelPendingTx(transactionManager, rent, reason);

        // trace the automatic cancel so admins see WHY the trip ended
        const systemLock = rent.bicycle?.locks?.[0];
        const nRentTrace = new RentTrace();
        nRentTrace.state = StateRentTrace.END_RENT;
        nRentTrace.status = StatusRentTrace.SUCCESS;
        nRentTrace.message = reason;
        nRentTrace.user_id = gUser.id;
        nRentTrace.bicycle_id = rent.bicycle?.id;
        nRentTrace.rent_id = rent.id;
        nRentTrace.lock_id = systemLock?.id;
        nRentTrace.IMEI = systemLock?.IMEI;
        nRentTrace.start_time = dayjs().toDate();
        await transactionManager.getRepository(RentTrace).save(nRentTrace);
      },
    );

    // Task 3.4 — terminal event after COMMIT, same shape as the
    // user-facing cancel (0 points charged; refund is in the FCM body).
    this.emitTripSocket(gUser.id, 'trip:ended', {
      rentId: rent.id,
      status: RentStatus.CANCELLED,
      totalPoints: 0,
    });

    // chuyến đã đóng — gỡ cả 2 job cảnh báo 15'/5' (best-effort)
    await this.cancelWarningJobs(rent.id);

    // refund notification to the user's devices (same pattern as the
    // other automatic trip notifications)
    const userDevice = rent.user?.devices ?? [];
    if (userDevice.length) {
      await this.notificationService.sendNotiToMultipleDevice({
        token: userDevice.map((i) => i.fcmToken),
        payloadData: {},
        title: 'Thông báo chuyến đi',
        body: `Chuyến đi đã được hệ thống tự động huỷ vì khóa xe không mở được. Số điểm ${amount} đã được hoàn lại vào ví của bạn. Xin lỗi vì sự bất tiện này!`,
      });
    }

    return true;
  }

  // =======  QUEUE =======
  /**
   * Ticket-flow redesign 2026-10-02 — hai job cảnh báo trước deadline
   * chuyến (thay job "startTime + minutesForOriginalPrice − 10" cũ):
   *   warning-end-rent-15 (delay = deadline − 15')
   *   warning-end-rent-5  (delay = deadline − 5')
   * Deadline tính bởi computeRentDeadline (min(giờ đóng cửa trạm hôm
   * nay, endTime vé pass); fallback startTime + minutesForOriginalPrice)
   * và truyền vào qua RMQ event 'schedule_warning_end_rent'. Dedupe qua
   * jobId ổn định (một job mỗi loại mỗi rent); processor re-check
   * trạng thái rent lúc fire nên chuyến đã kết thúc sẽ im lặng.
   */
  async scheduleWarningEndRent(
    userId: number,
    deadlineIso: string,
    rentId: number,
  ) {
    const deadline = dayjs(deadlineIso);
    const warnings = [
      {
        name: JOB_WARNING_END_RENT_15,
        minutes: 15,
        jobId: `warning-end-rent-15-${rentId}`,
      },
      {
        name: JOB_WARNING_END_RENT_5,
        minutes: 5,
        jobId: `warning-end-rent-5-${rentId}`,
      },
    ];

    for (const warning of warnings) {
      const delay = Math.max(
        deadline
          .subtract(warning.minutes, 'minute')
          .diff(dayjs(), 'millisecond'),
        0,
      );
      await this.queueService.addJob(
        QUEUE_TRIP_JOBS,
        warning.name,
        { userId, rentId },
        {
          delay,
          jobId: warning.jobId,
          removeOnComplete: true,
          attempts: 3,
          backoff: { type: 'exponential', delay: 30_000 },
        },
      );
    }
  }

  /**
   * Gỡ CẢ HAI job cảnh báo 15'/5' của một rent — gọi sau khi chuyến kết
   * thúc (endRent / manualEnd / systemEndOvertime / cancel). Best-effort:
   * job có thể đã fire hoặc hoàn tất — lỗi remove chỉ log; processor
   * vẫn tự re-check trạng thái rent lúc fire nên không bao giờ cảnh báo
   * nhầm chuyến đã đóng.
   */
  async cancelWarningJobs(rentId: number): Promise<void> {
    for (const jobId of [
      `warning-end-rent-15-${rentId}`,
      `warning-end-rent-5-${rentId}`,
    ]) {
      try {
        await this.queueService.getQueue(QUEUE_TRIP_JOBS).remove(jobId);
      } catch (error) {
        this.logger.warn(
          `[cancelWarningJobs] remove ${jobId} failed: ${error?.message}`,
        );
      }
    }
  }

  /**
   * BullMQ processor entry cho JOB_WARNING_END_RENT_15 / _5
   * (TripMaintenanceService worker). Chỉ cảnh báo khi chuyến vẫn đang
   * mở — rent đã COMPLETED/CANCELLED/REFUND là im lặng.
   */
  async processWarningEndRent(
    userId: number,
    rentId: number,
    minutesBefore: 15 | 5,
  ): Promise<void> {
    const rent = await this.rentRepository.findOne({
      where: { id: rentId },
      relations: ['bicycle'],
    });
    if (!rent) return;

    if (
      rent.status === RentStatus.COMPLETED ||
      rent.status === RentStatus.CANCELLED ||
      rent.status === RentStatus.REFUND
    ) {
      return;
    }

    const user = await getRepository(User).findOne({
      where: { id: userId },
      relations: ['devices'],
    });
    if (!user?.devices?.length) return;

    const body =
      minutesBefore === 15
        ? 'Còn 15 phút nữa là hết thời gian vé / trạm đóng cửa — vui lòng trả xe tại trạm gần nhất để tránh phí quá giờ.'
        : 'Còn 5 phút — hãy trả xe ngay tại trạm gần nhất.';

    await this.notificationService.sendNotiToMultipleDevice({
      token: user.devices.map((i) => i.fcmToken),
      payloadData: { type: 'END_RENT_WARNING', minutesBefore, rentId },
      title: 'Cảnh báo chuyến đi',
      body,
    });
  }

  /**
   * Task 2.2 — best-effort low-balance FCM fired when a start-rent
   * points gate rejects the request (debt gate / BLOCK ≥ 20000 gate).
   * Same device-guard pattern as temporaryUnlock's battery warning;
   * push failures are swallowed so the 400 the gate throws is intact.
   * Data rides on sendNotiToMultipleDevice (sendNoticeToUser has no
   * data parameter).
   */
  private async sendLowBalanceNotice(userId: number): Promise<void> {
    try {
      const userDevice = await getRepository(Device).find({
        where: { userId },
        order: { id: 'DESC' },
      });
      if (!userDevice.length) return;

      await this.notificationService.sendNotiToMultipleDevice({
        token: userDevice.map((i) => i.fcmToken),
        payloadData: { type: 'LOW_BALANCE' },
        title: 'ViVuBike — Số dư không đủ',
        body: 'Tài khoản không đủ điểm để thuê xe. Vui lòng nạp thêm điểm và thử lại.',
      });
    } catch (error) {
      this.logger.error(
        `🛑️ ~ [startRent] low-balance notice failed::: ${error?.message}`,
      );
    }
  }

  /**
   * Roadmap 2.4 — thưởng giới thiệu: khi chuyến vừa COMPLETED là chuyến
   * COMPLETED ĐẦU TIÊN của user VÀ user có referredById → referrer nhận
   * REFERRAL_REWARD_POINTS điểm thường (spendable ngay).
   *
   * - Reward đúng 1 lần: guard bằng tồn tại Bill REFERRAL_REWARD của cặp
   *   (referrer, rent) — gọi lại/retry không cộng điểm lần 2.
   * - Chạy SAU khi tx tiền chuyến đi đã commit: mọi lỗi ở đây chỉ log —
   *   chuyến đi đã kết thúc và endRent không thể được gọi lại, nên việc
   *   ném lỗi chỉ biến một endRent thành công thành 500.
   */
  private async maybeRewardReferral(user: User, rent: Rent): Promise<void> {
    try {
      if (!user.referredById) return;

      // chỉ thưởng nếu đây là chuyến COMPLETED đầu tiên của user
      const completedCount = await this.rentRepository.count({
        where: { userId: user.id, status: RentStatus.COMPLETED },
      });
      if (completedCount !== 1) return;

      const referrer = await getRepository(User).findOne({
        where: { id: user.referredById },
      });
      if (!referrer) return;

      // guard đã-reward: Bill REFERRAL_REWARD của cặp (referrer, rent)
      const rewarded = await getRepository(Bill).findOne({
        where: {
          action: BillAction.REFERRAL_REWARD,
          userId: referrer.id,
          rentId: rent.id,
        },
      });
      if (rewarded) return;

      await this.rentRepository.manager.transaction(
        async (transactionManager: EntityManager) => {
          await this.walletService.lockWallet(transactionManager, referrer.id);
          await this.walletService.adjust(transactionManager, referrer.id, {
            points: REFERRAL_REWARD_POINTS,
          });

          const nBill = new Bill();
          nBill.amount = REFERRAL_REWARD_POINTS;
          nBill.points = REFERRAL_REWARD_POINTS;
          nBill.action = BillAction.REFERRAL_REWARD;
          nBill.userId = referrer.id; // người nhận thưởng
          nBill.rentId = rent.id;
          nBill.userShareId = user.id; // người được giới thiệu (nguyên nhân thưởng)
          nBill.userReceiverId = referrer.id;
          nBill.description = `Thưởng giới thiệu từ ${user.fullName}`;
          nBill.transactionType = TransactionType.REVENUE;
          await transactionManager.getRepository(Bill).save(nBill);
        },
      );

      this.logger.log(
        `[referral] referrer ${referrer.id} rewarded +${REFERRAL_REWARD_POINTS} (first COMPLETED rent ${rent.id} of user ${user.id})`,
      );

      // FCM cho referrer — device-guarded, best-effort
      try {
        const referrerDevice = await getRepository(Device).find({
          where: { userId: referrer.id },
          order: { id: 'DESC' },
        });
        if (referrerDevice.length) {
          await this.notificationService.sendNotiToMultipleDevice({
            token: referrerDevice.map((i) => i.fcmToken),
            payloadData: { type: 'REFERRAL_REWARD' },
            title: 'Thưởng giới thiệu',
            body: `Chúc mừng! Bạn nhận được +${REFERRAL_REWARD_POINTS} điểm thưởng vì ${user.fullName} đã hoàn thành chuyến đi đầu tiên. Điểm có thể dùng ngay để thuê xe.`,
          });
        }
      } catch (error) {
        this.logger.error(
          `🛑️ ~ [maybeRewardReferral] notice failed::: ${error?.message}`,
        );
      }
    } catch (error) {
      this.logger.error(
        `🛑️ ~ [maybeRewardReferral] rent ${rent.id} failed::: ${error?.message}`,
      );
    }
  }

  /**
   * Rule 2 (redesign 2026-10-02) — cảnh báo "điểm sắp không đủ chi trả
   * OT": gọi sau khi telemetry áp state. Nếu chuyến vẫn đang chạy và
   * ĐANG trong overtime (tổng phút đi > minutesForOriginalPrice) → dự
   * tính OT = ceil(phút OT / minutesForOverTimePrice) × overTimePrice;
   * nếu điểm user không đủ chi trả dự tính → FCM nhắc trả xe/nạp điểm.
   * ĐÂY LÀ CẢNH BÁO DỰ TÍNH, không phải hóa đơn — bill vẫn chỉ ghi ở
   * endRent. Throttle exactly-once per rent bằng Redis key
   * ot-warn:{rentId} NX EX 24h. Best-effort: mọi lỗi chỉ log, không
   * được ảnh hưởng telemetry.
   */
  private async maybeWarnOvertimeShortfall(
    rent: Rent,
    currentStatus: RentStatus,
  ): Promise<void> {
    try {
      if (
        currentStatus !== RentStatus.ACTIVE &&
        currentStatus !== RentStatus.TEMPORARY
      ) {
        return;
      }
      if (!rent.startTime) return;

      const minutesGo = dayjs().diff(dayjs(rent.startTime), 'minute');
      const ticketUser = await getRepository(TicketUser).findOne({
        where: { id: rent.ticketId },
        relations: ['ticket'],
      });
      const ticket = ticketUser?.ticket;
      const minutesFree = ticket?.minutesForOriginalPrice ?? 0;
      if (minutesGo <= minutesFree) return;

      const perStepMinutes = ticket?.minutesForOverTimePrice ?? 0;
      const stepPrice = ticket?.overTimePrice ?? 0;
      if (perStepMinutes <= 0 || stepPrice <= 0) return;

      // cùng công thức làm tròn với calculateJourney
      const projectedOvertime =
        Math.ceil((minutesGo - minutesFree) / perStepMinutes) * stepPrice;
      const user = rent.user; // đã load kèm devices trong applyTelemetryPacket
      if (!user || user.points >= projectedOvertime) return;

      // throttle: tối đa 1 cảnh báo / rent / 24h
      const claimed = await this.redisService.setIfNotExists(
        `ot-warn:${rent.id}`,
        '1',
        86_400,
      );
      if (!claimed) return;

      if (user.devices?.length) {
        await this.notificationService.sendNoticeToUser({
          content:
            'Điểm của bạn có thể không đủ trả phí quá giờ. Vui lòng trả xe hoặc nạp thêm điểm.',
          title: 'Cảnh báo chuyến đi',
          tokens: user.devices.map((i) => i.fcmToken),
          user,
        });
      }
    } catch (error) {
      this.logger.warn(
        `[ot-warn] rent ${rent.id} shortfall notice failed: ${error?.message}`,
      );
    }
  }

  /**
   * Telemetry state machine (ex lock.service queueSyncStatusUserRent).
   * Packets are at-least-once and may arrive late: every status write is
   * checked against the state machine — an illegal transition (e.g. an
   * unlock packet while the rent is PENDING_RETURN) is skipped with a
   * warning instead of being applied.
   */
  async applyTelemetryPacket(
    IMEI: string,
    sendNoti?: boolean,
    saveTracking?: boolean,
  ) {
    try {
      // for new model
      const lock = await getRepository(Lock).findOne({
        where: { IMEI },
        relations: ['bicycle'],
      });
      if (!lock?.bicycle) return;

      const nRentTrace = new RentTrace();
      nRentTrace.start_time = dayjs().toDate();
      nRentTrace.IMEI = IMEI;

      // check rent
      const [bicycle, rent] = await Promise.all([
        this.bicycleRepository.findOne({
          where: { id: lock.bicycle.id },
        }),
        this.rentRepository.findOne({
          where: {
            bicycleId: lock.bicycle.id,
            status: In([
              RentStatus.ACTIVE,
              RentStatus.TEMPORARY,
              RentStatus.PENDING_RENT,
              RentStatus.PENDING_RETURN,
            ]),
          },
          relations: ['user', 'user.devices'],
          order: { id: 'DESC' },
        }),
      ]);
      if (bicycle) {
        nRentTrace.bicycle_id = bicycle.id;
        nRentTrace.lock_id = lock.id;
        nRentTrace.lat_lock = lock.lat;
        nRentTrace.long_lock = lock.long;
        nRentTrace.status = StatusRentTrace.SUCCESS;

        // xe chua thue
        if (
          bicycle.status === Status.LOCKED ||
          bicycle.status === Status.UNLOCKED
        ) {
          const nextBicycleStatus = lock.isLocked
            ? Status.LOCKED
            : Status.UNLOCKED;
          if (
            this.tripStateService.canBicycleTransition(
              bicycle.status,
              nextBicycleStatus,
            )
          ) {
            await this.bicycleRepository.update(
              { id: bicycle.id },
              {
                status: nextBicycleStatus,
              },
            );

            if (sendNoti) {
              nRentTrace.state = StateRentTrace.PACKAGE_LOCK;
              if (!lock.isLocked) {
                // gui mail canh bao
                nRentTrace.message = 'Khoá xe đã mở, chưa có người thuê';
              } else {
                nRentTrace.message = 'Khoá xe đã đóng, chưa có người thuê';
              }
              await this.rentTraceRepository.save(nRentTrace);
            }
          } else {
            this.logger.warn(
              `[telemetry] skip bicycle ${bicycle.status} → ${nextBicycleStatus} (IMEI: ${IMEI})`,
            );
          }
        } else {
          // xe dang duoc thue
          const nextBicycleStatus = lock.isLocked
            ? Status.TEMPORARY
            : Status.RENTAL;
          if (
            this.tripStateService.canBicycleTransition(
              bicycle.status,
              nextBicycleStatus,
            )
          ) {
            await this.bicycleRepository.update(
              { id: bicycle.id },
              {
                status: nextBicycleStatus,
              },
            );
          } else {
            this.logger.warn(
              `[telemetry] skip bicycle ${bicycle.status} → ${nextBicycleStatus} (IMEI: ${IMEI})`,
            );
          }
        }
      }

      // Xe đang thuê
      if (rent) {
        const userDevice = rent.user.devices;

        if (saveTracking) {
          const tracking = new Tracking();
          tracking.lat = lock.lat;
          tracking.long = lock.long;
          tracking.rent = rent;
          await this.trackingRepository.save(tracking);
        }

        // Mở khoá thành công
        if (!rent.unlocked_at && !lock.isLocked) {
          if (
            this.tripStateService.canTripTransition(
              rent.status,
              RentStatus.ACTIVE,
            )
          ) {
            // Cập nhật mở khoá thuê
            await this.rentRepository.update(
              {
                id: rent.id,
              },
              {
                status: RentStatus.ACTIVE,
                unlock_success: true,
                unlocked_at: lock.lastUnlockTime,
              },
            );

            // Rule 2 — cảnh báo dự tính OT khi điểm sắp không đủ (1 lần/rent)
            await this.maybeWarnOvertimeShortfall(rent, RentStatus.ACTIVE);

            // Task 3.4 — realtime state cho FE (thay polling). Emits are
            // best-effort; bicycleStatus mirrors what the packet means
            // for the bike: open lock on a rented bicycle = RENTAL.
            this.emitTripSocket(rent.user.id, 'trip:state', {
              rentId: rent.id,
              status: RentStatus.ACTIVE,
              stateRent: StateRent.ACTIVE,
              bicycleStatus: Status.RENTAL,
            });

            // send noti: mo khoa thanh cong
            if (userDevice.length) {
              const title = `Thông báo trạng thái khóa xe`;
              const content = `Khóa xe: ${bicycle.name} đã mở. Bạn có thể hủy chuyến đi trong vòng 3 phút nếu khóa xe chưa mở.`;

              await this.notificationService.sendNoticeToUser({
                content,
                title,
                tokens: userDevice.map((i) => i.fcmToken),
                user: rent.user,
              });
            }

            nRentTrace.state = StateRentTrace.START_RENT;
            nRentTrace.message = 'Mở khoá thuê xe thành công + gửi thông báo';
            nRentTrace.rent_id = rent.id;
            nRentTrace.user_id = rent.user.id;
            nRentTrace.is_unlocked = true;
            await this.rentTraceRepository.save(nRentTrace);

            return;
          }
          this.logger.warn(
            `[telemetry] skip rent ${rent.status} → ACTIVE first-unlock (rentId: ${rent.id}, IMEI: ${IMEI})`,
          );
        }

        // Khoá mở (xe khoá tạm)
        if (!lock.isLocked) {
          if (
            this.tripStateService.canTripTransition(
              rent.status,
              RentStatus.ACTIVE,
            )
          ) {
            await this.rentRepository.update(
              {
                id: rent.id,
              },
              {
                status: RentStatus.ACTIVE,
              },
            );

            // Rule 2 — cảnh báo dự tính OT khi điểm sắp không đủ (1 lần/rent)
            await this.maybeWarnOvertimeShortfall(rent, RentStatus.ACTIVE);

            // Task 3.4 — same realtime state push for the temporary-
            // unlock-opened path (bike rides again).
            this.emitTripSocket(rent.user.id, 'trip:state', {
              rentId: rent.id,
              status: RentStatus.ACTIVE,
              stateRent: StateRent.ACTIVE,
              bicycleStatus: Status.RENTAL,
            });

            if (sendNoti) {
              const title = `Thông báo trạng thái khóa xe`;
              const content = `Khóa xe: ${bicycle.name} đã mở. Nếu khóa không mở, vui lòng báo cáo cho bộ phận hỗ trợ xe.`;

              await this.notificationService.sendNoticeToUser({
                content,
                title,
                tokens: userDevice.map((i) => i.fcmToken),
                user: rent.user,
              });

              nRentTrace.state = StateRentTrace.UNLOCK_TEMP;
              nRentTrace.message = 'Mở khoá tạm thành công + gửi thông báo';
              nRentTrace.rent_id = rent.id;
              nRentTrace.user_id = rent.user.id;
              nRentTrace.is_unlocked = true;

              await this.rentTraceRepository.save(nRentTrace);
            }

            return;
          }
          this.logger.warn(
            `[telemetry] skip rent ${rent.status} → ACTIVE (rentId: ${rent.id}, IMEI: ${IMEI})`,
          );
        }

        // Khoá đóng
        if (lock.isLocked) {
          if (
            this.tripStateService.canTripTransition(
              rent.status,
              RentStatus.TEMPORARY,
            )
          ) {
            await this.rentRepository.update(
              {
                id: rent.id,
              },
              {
                status: RentStatus.TEMPORARY,
              },
            );

            // Rule 2 — cảnh báo dự tính OT khi điểm sắp không đủ (1 lần/rent)
            await this.maybeWarnOvertimeShortfall(rent, RentStatus.TEMPORARY);

            // Task 3.4 — realtime state push: lock closed on a rented
            // bike = temporary hold (FE shows "ready to end trip").
            this.emitTripSocket(rent.user.id, 'trip:state', {
              rentId: rent.id,
              status: RentStatus.TEMPORARY,
              stateRent: StateRent.TEMPORARY,
              bicycleStatus: Status.TEMPORARY,
            });

            if (sendNoti) {
              const title = `Thông báo trạng thái khóa xe`;
              const content = `Khóa xe: ${bicycle.name} đã đóng. Vui lòng kiểm tra khóa, nếu khóa chưa đóng bạn có thể báo cáo cho bộ phận hỗ trợ xe.`;

              await this.notificationService.sendNoticeToUser({
                content,
                title,
                tokens: userDevice.map((i) => i.fcmToken),
                user: rent.user,
              });

              nRentTrace.state = StateRentTrace.TEMPORARY;
              nRentTrace.message = 'Đóng khoá tạm thành công + gửi thông báo';
              nRentTrace.rent_id = rent.id;
              nRentTrace.user_id = rent.user.id;

              await this.rentTraceRepository.save(nRentTrace);
            }

            return;
          }
          this.logger.warn(
            `[telemetry] skip rent ${rent.status} → TEMPORARY (rentId: ${rent.id}, IMEI: ${IMEI})`,
          );
        }
      }

      return;
    } catch (error) {
      console.log('🛑️ ~ Errors [applyTelemetryPacket]', error);
    }
  }
}
