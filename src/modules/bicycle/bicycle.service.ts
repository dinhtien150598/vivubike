import { getRepository } from '@common/utils/legacy-repository';
import { RABBITMQ_CLIENT } from '@shared/rabbitmq/rabbitmq.constants';
import Lock from '@modules/lock/entities/lock.entity';
import Rent from '@modules/rent/entities/rent.entity';
import {
  MessageRentTrace,
  MIN_POINTS_TO_PAYMENT,
  PaymentStatus,
  RentStatus,
  STARTRENT_BLOCK_RADIUS,
  StateBicycle,
  StateRent,
  StateRentTrace,
  StatusRentTrace,
} from '@modules/rent/rent.constant';
import { RentService } from '@modules/rent/rent.service';
import Station from '@modules/station/entities/station.entity';
import { StationService } from '@modules/station/station.service';
import User from '@modules/user/entities/user.entity';
import { WalletService } from '@modules/user/wallet.service';
import { HttpService } from '@nestjs/axios';
import {
  BadRequestException,
  forwardRef,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { InjectRepository } from '@nestjs/typeorm';
import {
  getBattery,
  getDistance,
  parseLatLngLocation,
  promiseDelay1s,
  promiseDelay200ms,
} from '@common/utils/common';
import { List } from '@common/utils/list-response';
import { OrderBy } from '@common/utils/order-by';
import { pageParams, toList } from '@common/utils/pagination';
import * as dayjs from 'dayjs';
import * as timezone from 'dayjs/plugin/timezone';
import * as utc from 'dayjs/plugin/utc';
import { pick, toLower, trim } from 'lodash';
import { I18nService } from 'nestjs-i18n';
import {
  Between,
  Brackets,
  EntityManager,
  Not,
  Repository,
  SelectQueryBuilder,
  UpdateResult,
} from 'typeorm';
import { BillAction, BillType } from '../bill/bill.constant';
import Bill from '../bill/entities/bill.entity';
import Device from '../device/entities/device.entity';
import { LogsService } from '../logs/logs.service';
import { NotificationService } from '../notification/notification.service';
import { RentTrace } from '../rent/entities/rent-trace.entity';
import TicketUser from '../ticket/entities/ticketUser.entity';
import { TicketType } from '../ticket/ticket.constant';
import { TicketService } from '../ticket/ticket.service';
import { getLockCommand } from '@common/utils/lock-command';
import { BATTERY_READY_TO_USE, ProtocolLock } from './../lock/lock.constant';
import { LockService } from './../lock/lock.service';
import { bicycleStatusReadyRent, Status } from './bicycle.constants';
import { CreateBicycleDto } from './dto/create-bicycle.dto';
import { DetailBicycleDto } from './dto/detail-bicycle.dto';
import { FindByNameDto } from './dto/find-by-name.dto';
import { ListBicycleDto, SortByBicycle } from './dto/list-bicycle.dto';
import { TemporaryUnlockBicycleDto } from './dto/tempo-unlock-bicycle.dto';
import { UnlockBicycleDto } from './dto/unlock-bicycle.dto';
import { UpdateBicycleDto } from './dto/update-bicycle.dto';
import Bicycle from './entities/bicycle.entity';
import { SystemConfig } from '../system-config/entities/system-config.entity';
import { LIST_IMEI_SETUP_BEACON } from '@common/constants/beacon';
import { GetLogHistoryDto } from './dto/get-log-history.dto';
import { RedisService } from '@shared/redis/redis.service';

dayjs.extend(utc);
dayjs.extend(timezone);

@Injectable()
export class BicycleService {
  private readonly logger = new Logger(BicycleService.name);

  constructor(
    @InjectRepository(Bicycle)
    private bicycleRepository: Repository<Bicycle>,
    private readonly i18n: I18nService,
    @Inject(forwardRef(() => StationService))
    private readonly stationService: StationService,
    @Inject(forwardRef(() => RentService))
    private readonly rentService: RentService,
    private readonly httpService: HttpService,
    private readonly logsService: LogsService,
    private readonly lockService: LockService,
    private readonly ticketService: TicketService,
    private readonly notificationService: NotificationService,
    private readonly walletService: WalletService,
    @Inject(RABBITMQ_CLIENT)
    private client: ClientProxy,
    private readonly redisService: RedisService,
  ) {}

  async create(
    {
      name,
      description,
      licensePlate,
      stationId,
      isActive,
      lockId,
      color,
      dateOfMaintain,
      dateOfUse,
      productionDate,
      state,
      vendor,
    }: CreateBicycleDto,
    lang: string,
  ): Promise<Bicycle> {
    const trimName: string = trim(name);
    if (!trimName) {
      const message: string = await this.i18n.t('bicycle.nameRequired', {
        lang,
      });
      throw new BadRequestException(message);
    }

    const trimPlate: string = trim(licensePlate);
    const lowerPlate = toLower(trimPlate);
    const findByLicense: Bicycle = await this.bicycleRepository
      .createQueryBuilder('bicycle')
      .where('LOWER(bicycle.licensePlate) = :bPlate', {
        bPlate: lowerPlate,
      })
      .getOne();
    if (findByLicense) {
      const message: string = await this.i18n.t('bicycle.exist.licensePlate', {
        lang,
      });
      throw new BadRequestException(message);
    }

    const nBicycle: Bicycle = new Bicycle();
    nBicycle.name = trimName;
    nBicycle.description = trim(description);
    nBicycle.licensePlate = trimPlate;
    nBicycle.isActive = isActive;
    const trimVendor = trim(vendor);
    if (trimVendor) {
      nBicycle.vendor = trimVendor;
    }
    const trimColor = trim(color);
    if (trimColor) {
      nBicycle.color = trimColor;
    }
    if (productionDate) {
      const validDate = dayjs(productionDate).isValid();
      nBicycle.productionDate = validDate
        ? dayjs(productionDate).toDate()
        : null;
    }
    if (dateOfUse) {
      const validDate = dayjs(dateOfUse).isValid();
      nBicycle.dateOfUse = validDate ? dayjs(dateOfUse).toDate() : null;
    }
    if (dateOfMaintain) {
      const validDate = dayjs(dateOfMaintain).isValid();
      nBicycle.dateOfMaintain = validDate
        ? dayjs(dateOfMaintain).toDate()
        : null;
    }
    if (state) {
      nBicycle.state = state;
    }
    if (stationId) {
      const station: Station = await this.stationService.findByCondition({
        id: stationId,
      });
      if (!station) {
        const message: string = await this.i18n.t('station.notFound', {
          lang,
        });
        throw new BadRequestException(message);
      }

      nBicycle.station = station;
    }
    if (lockId) {
      const lock: Lock = await getRepository(Lock).findOne({
        where: { id: lockId },
      });
      if (!lock) {
        const message: string = await this.i18n.t('lock.notFound', {
          lang,
        });
        throw new BadRequestException(message);
      }
      if (!lock.isActive) {
        const message: string = await this.i18n.t('lock.notActive', { lang });
        throw new BadRequestException(message);
      }

      nBicycle.locks = [lock];
    }

    return await this.bicycleRepository.save(nBicycle);
  }

  async find(query: ListBicycleDto): Promise<List<Bicycle>> {
    const {
      sortBy = SortByBicycle.ID,
      orderBy = OrderBy.DESC,
      isActive,
      status,
      isCharge,
      lockStatus,
      organizationId,
      search,
    } = query;

    const { page, limit, skip } = pageParams(query);

    const queryBuilder: SelectQueryBuilder<Bicycle> = this.bicycleRepository
      .createQueryBuilder('bicycle')
      .leftJoinAndSelect('bicycle.station', 'station')
      .leftJoinAndSelect('station.organization', 'organization')
      .leftJoinAndSelect('bicycle.locks', 'locks')
      .leftJoinAndSelect('locks.sim', 'sim');

    const trimSearch = search ? toLower(trim(search)) : null;
    if (trimSearch) {
      queryBuilder.andWhere(
        new Brackets((qb) => {
          qb.where(
            'LOWER(bicycle.name) LIKE :bSearch OR LOWER(bicycle.licensePlate) LIKE :bSearch OR sim.phone LIKE :bSearch',
            {
              bSearch: `%${trimSearch}%`,
            },
          );
        }),
      );
    }
    if (status) {
      queryBuilder.andWhere('bicycle.status = :bStatus', { bStatus: status });
    }
    if (typeof isActive !== 'undefined') {
      queryBuilder.andWhere('bicycle.isActive = :bIsActive', {
        bIsActive: isActive,
      });
    }
    if (typeof isCharge !== 'undefined') {
      queryBuilder.andWhere('locks.isCharge = :lIsCharge', {
        lIsCharge: isCharge,
      });
    }
    if (lockStatus) {
      queryBuilder.andWhere('locks.attempTurnOnGps <= :lStatus', {
        lStatus: bicycleStatusReadyRent,
      });
    }
    if (organizationId) {
      queryBuilder.andWhere('station.organizationId = :sOrganizationId', {
        sOrganizationId: Number(organizationId),
      });
    }

    const [data, total]: [Bicycle[], number] = await queryBuilder
      .orderBy(`bicycle.${sortBy}`, orderBy)
      .skip(skip)
      .take(limit)
      .getManyAndCount();

    return toList([data, total], page, limit);
  }

  async findOne(
    id: number,
    lang: string,
    query?: DetailBicycleDto,
  ): Promise<Bicycle> {
    const bicycle: Bicycle = await this.bicycleRepository.findOne({
      where: { id },
      relations: ['station', 'locks'],
    });

    if (!bicycle) {
      const message: string = await this.i18n.t('bicycle.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    if (query && query.lat && query.long && bicycle?.station?.id) {
      const { lat, long } = query;

      const station: Station =
        await this.stationService.findOneWithDistanceNotRelation(
          bicycle.station.id,
          lat,
          long,
        );

      bicycle.station = station;
    }

    return bicycle;
  }

  async findByName(query: FindByNameDto) {
    const { name } = query;
    return await this.bicycleRepository
      .createQueryBuilder('bicycle')
      .where('LOWER(bicycle.name) LIKE LOWER(:bName)', { bName: `%${name}%` })
      .andWhere('bicycle.status IN (:...bStatus)', {
        bStatus: [Status.LOCKED, Status.UNLOCKED],
      })
      .andWhere('bicycle.isActive = TRUE')
      .orderBy('bicycle.id', 'DESC')
      .getMany();
  }

  // api
  // [GET - /bicycle/scan/:code]
  async findByCode(user: User, code: string, lang: string): Promise<Bicycle> {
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
      await getLockCommand({
        IMEI: lock.IMEI,
        httpService: this.httpService,
        command: '/beacon/search-again',
        method: 'get',
        isNewModel: true,
      });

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

  async findByCondition(
    condition: Record<string, string | number>,
  ): Promise<Bicycle> {
    return await this.bicycleRepository.findOne(condition);
  }

  // [POST - /bicycle/unlock]
  /**
   * @WHAT :Mở khóa xe và thuê xe
   * @TODO :
   * - 1: Kiểm tra trạng thái xe (hoạt động, trong trạm, đã gán khóa, chưa thuê) và vé
   * - 2: Kiểm tra trạng thái khóa (có kết nối gps, hoạt động, % pin đạt yc, tọa độ khóa chính xác)
   * - 3: Thực hiện gọi lệnh mở khóa (giới hạn chờ 5s) và tạo hóa đơn thuê xe
   */
  async unlock(
    { bicycleId, ticketType, lat, long }: UnlockBicycleDto,
    user: User,
    lang: string,
  ) {
    const getUser = await getRepository(User).findOne({
      where: { id: user.id },
    });
    if (!getUser) throw new BadRequestException('User not found');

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
    if (bicycle.status !== Status.LOCKED) {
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
    // Nếu vé ngày => check tồn tại vé ngày user
    if (ticketType === TicketType.DAY) {
      ticketUser = await this.ticketService.findTicketDayUser(user);
      if (!ticketUser) {
        const message: string = await this.i18n.t('ticket.notFoundTicketDay', {
          lang,
        });
        throw new BadRequestException(message);
      }
    }

    const systemConfig = await getRepository(SystemConfig).findOne({});
    const diffTime = lock.lastHeartbeatSent
      ? dayjs().diff(dayjs(lock.lastHeartbeatSent).toDate(), 'minute')
      : 100;
    this.logger.debug('🚀️ ~ [unlock - lastHeartbeatSent]:::', {
      diffTime,
      lastHeartbeatSent: lock.lastHeartbeatSent,
    });

    if (diffTime > 15 || !lock.lat || !lock.long) {
      await getLockCommand({
        command: '/status',
        IMEI: lock.IMEI,
        httpService: this.httpService,
        method: 'post',
        isNewModel: true,
      });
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
    /**
     * @WHAT :tam thoi bo check diem no
     */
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

      throw new BadRequestException(message);
    } else {
      if (
        getUser.points < MIN_POINTS_TO_PAYMENT &&
        ticketType === TicketType.BLOCK
      ) {
        const pointRecharge = MIN_POINTS_TO_PAYMENT - getUser.points;
        const message: string = await this.i18n.t('rent.notEnoughPayment', {
          lang,
          args: {
            points: MIN_POINTS_TO_PAYMENT,
            user_point: Math.abs(getUser.points),
            point_recharge: pointRecharge,
          },
        });

        throw new BadRequestException(message);
      }
    }

    // Cập nhật trạng thái xe - đã thuê
    const respUpdateBicycle = await this.bicycleRepository.update(
      {
        id: bicycleId,
        status: Status.LOCKED,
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
          await getLockCommand({
            IMEI: lock.IMEI,
            httpService: this.httpService,
            command: '/beacon/search-again',
            method: 'get',
            isNewModel: true,
          });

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
      await this.bicycleRepository.manager
        .transaction(async (transactionManager: EntityManager) => {
          //  tạo vé BLOCK cho user nếu chưa có vé ngày
          ticketUser = await this.ticketService.useTicketUser(
            ticketUser,
            getUser,
            transactionManager,
          );
          if (ticketType === TicketType.BLOCK) {
            // update điểm user nếu là vé ngày (BLOCK)
            const ticket = ticketUser.ticket;
            const ticketPoint = ticket.price;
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

          nRent = await this.rentService.createWithTransaction(
            rentEntity,
            transactionManager,
          );

          nRentTrace.rent = nRent;

          // Tạo hóa đơn
          const nBill = new Bill();
          nBill.ticket_price = ticketUser.ticket.price || 0;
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
        isUnlockSuccess = await this.lockService.respUnlockLock(lock.IMEI);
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

        bicycle.status = isLockOpen ? Status.RENTAL : Status.PENDING_RENT;
        bicycle = await getRepository(Bicycle).save(bicycle);

        nRent.status = RentStatus.ACTIVE;
        if (isLockOpen) {
          nRent.unlock_success = true;
        }
        nRent = await getRepository(Rent).save(nRent);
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

      // queue schedule end rent
      const minuteRent = nRent.ticket.ticket.minutesForOriginalPrice;
      const sheduleTime = dayjs(nRent.startTime)
        .add(minuteRent - 10, 'minute')
        .toDate();
      this.client.emit('schedule_warning_end_rent', {
        userId: getUser.id,
        rentId: nRent.id,
        sheduleTime: sheduleTime,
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
        status: RentStatus.ACTIVE,
        stateRent: isUnlockSuccess ? StateRent.ACTIVE : StateRent.PENDING_RENT,
        stateBicycle: isUnlockSuccess ? 'Đang mở' : 'Đang thực hiện thuê',
      };
    } catch (error) {
      console.log('🛑️ ~ Errors [unLock]::::', error);
      await this.bicycleRepository.update(
        {
          id: bicycleId,
        },
        { status: bicycle.status },
      );
      if (error?.status === HttpStatus.BAD_REQUEST) {
        throw error;
      } else {
        throw new BadRequestException(error);
      }
    } finally {
      await getRepository(RentTrace).save(nRentTrace);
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

    let queryBuilder = getRepository(Rent)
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
        unlockSuccess = await this.lockService.respUnlockLock(lock.IMEI);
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

      await Promise.all([
        getRepository(Rent).update(
          { id: rent.id },
          {
            status: RentStatus.ACTIVE,
          },
        ),
        getRepository(Bicycle).update(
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
      await getRepository(RentTrace).save(nRentTrace);
    }
  }

  async setLocked(bicycle: Bicycle, transactionManager: EntityManager) {
    return transactionManager
      .getRepository(Bicycle)
      .update({ id: bicycle.id }, { status: Status.LOCKED });
  }

  async update(
    id: number,
    {
      name,
      description,
      licensePlate,
      stationId,
      isActive,
      lockId,
      color,
      dateOfMaintain,
      dateOfUse,
      productionDate,
      state,
      vendor,
    }: UpdateBicycleDto,
    lang: string,
  ): Promise<Bicycle> {
    return await this.bicycleRepository.manager
      .transaction(async (txManager: EntityManager) => {
        const bicycle: Bicycle = await this.findOne(id, lang);
        const isBicycleRenting =
          await this.rentService.checkBicycleIsRented(id);
        if (isBicycleRenting) {
          const message: string = await this.i18n.t('bicycle.notUpdate', {
            lang,
          });
          throw new BadRequestException(message);
        }

        const trimName: string = trim(name);
        const trimPlate: string = trim(licensePlate);
        if (trimName && trimName !== bicycle.name) {
          bicycle.name = trimName;
        }

        if (trimPlate && bicycle.licensePlate !== trimPlate) {
          const existLicense: Bicycle = await this.bicycleRepository.findOne({
            where: {
              licensePlate: trimPlate,
              id: Not(bicycle.id),
            },
          });
          if (existLicense) {
            const message: string = await this.i18n.t(
              'bicycle.exist.licensePlate',
              {
                lang,
              },
            );
            throw new BadRequestException(message);
          }

          bicycle.licensePlate = trimPlate;
        }
        if (trim(description) && trim(description) !== bicycle.description) {
          bicycle.description = trim(description);
        }
        if (typeof isActive !== 'undefined' && bicycle.isActive !== isActive) {
          bicycle.isActive = isActive;
        }
        if (stationId && stationId !== bicycle?.station?.id) {
          const station: Station = await this.stationService.findByCondition({
            id: stationId,
          });
          if (!station) {
            const message: string = await this.i18n.t('station.notFound', {
              lang,
            });
            throw new BadRequestException(message);
          }

          bicycle.station = station;
        }
        if (lockId) {
          const lock: Lock = await getRepository(Lock).findOne({
            where: { id: lockId },
            relations: ['bicycle'],
          });
          // check lock is in bicycle be rented.
          if (!lock) {
            const message: string = await this.i18n.t('lock.notFound', {
              lang,
            });
            throw new BadRequestException(message);
          }
          if (!lock.isActive) {
            const message: string = await this.i18n.t('lock.notActive', {
              lang,
            });
            throw new BadRequestException(message);
          }
          if (lock.bicycle?.status === Status.RENTAL) {
            const message: string = await this.i18n.t('lock.bicycleRented', {
              lang,
            });
            throw new BadRequestException(message);
          }

          bicycle.locks = [lock];
        }
        if (color) {
          bicycle.color = color;
        }
        if (vendor) {
          bicycle.vendor = vendor;
        }
        if (productionDate) {
          const validDate = dayjs(productionDate).isValid();
          bicycle.productionDate = validDate
            ? dayjs(productionDate).toDate()
            : bicycle.productionDate;
        }
        if (dateOfUse) {
          const validDate = dayjs(dateOfUse).isValid();
          bicycle.dateOfUse = validDate
            ? dayjs(dateOfUse).toDate()
            : bicycle.dateOfUse;
        }
        if (dateOfMaintain) {
          const validDate = dayjs(dateOfMaintain).isValid();
          bicycle.dateOfMaintain = validDate
            ? dayjs(dateOfMaintain).toDate()
            : bicycle.dateOfMaintain;
        }
        if (state) {
          bicycle.state = state;
        }

        return await txManager.getRepository(Bicycle).save(bicycle);
      })
      .catch((err) => {
        if (err?.status === HttpStatus.BAD_REQUEST) {
          throw err;
        }

        throw new BadRequestException(err?.message ?? err);
      });
  }

  async updateBicycle(
    bicycle: Bicycle,
    payload: Partial<Bicycle>,
  ): Promise<UpdateResult> {
    return this.bicycleRepository.update(bicycle.id, payload);
  }

  async remove(id: number, lang: string) {
    try {
      const bicycle = await this.bicycleRepository.findOne({
        where: { id: Number(id) },
        relations: ['locks', 'station'],
      });
      if (!bicycle) {
        const message: string = await this.i18n.t('bicycle.notFound', {
          lang,
        });

        throw new BadRequestException(message);
      }
      bicycle.locks = [];
      bicycle.station = null;
      bicycle.licensePlate = `del-${bicycle.licensePlate}`;
      bicycle.deletedAt = dayjs().toDate();
      await this.bicycleRepository.save(bicycle);

      return true;
    } catch (error) {
      console.log('🛑️ ~ Errors [remove bicycle]', error);
      throw error;
    }
  }

  async getLogHistory(bicycleId: number, query: GetLogHistoryDto) {
    const { fromDate, toDate } = query;

    const { page, limit, skip } = pageParams(query);

    const [data, total]: [RentTrace[], number] = await getRepository(
      RentTrace,
    ).findAndCount({
      where: {
        bicycle_id: bicycleId,
        ...(fromDate && toDate
          ? {
              created_at: Between(
                dayjs(fromDate).toDate(),
                dayjs(toDate).toDate(),
              ),
            }
          : {}),
      },
      relations: ['rent', 'user', 'lock'],
      order: { id: 'DESC' },
      skip,
      take: limit,
    });

    return toList([data, total], page, limit);
  }
}
