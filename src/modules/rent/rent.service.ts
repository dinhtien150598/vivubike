import { getRepository } from '@common/utils/legacy-repository';
import { RABBITMQ_CLIENT } from '@shared/rabbitmq/rabbitmq.constants';
import { BicycleService } from '@modules/bicycle/bicycle.service';
import {
  BillAction,
  BillType,
  TransactionType,
} from '@modules/bill/bill.constant';
import Bill from '@modules/bill/entities/bill.entity';
import Lock from '@modules/lock/entities/lock.entity';
import { ReportService } from '@modules/report/report.service';
import Station from '@modules/station/entities/station.entity';
import { StationService } from '@modules/station/station.service';
import Ticket from '@modules/ticket/entities/ticket.entity';
import TicketUser from '@modules/ticket/entities/ticketUser.entity';
import { TicketService } from '@modules/ticket/ticket.service';
import User from '@modules/user/entities/user.entity';
import { UserService } from '@modules/user/user.service';
import { WalletService } from '@modules/user/wallet.service';
import { HttpService } from '@nestjs/axios';
import {
  BadRequestException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  forwardRef,
} from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { InjectEntityManager, InjectRepository } from '@nestjs/typeorm';
import { List } from '@common/utils/list-response';
import { OrderBy } from '@common/utils/order-by';
import { pageParams, toList } from '@common/utils/pagination';
import * as dayjs from 'dayjs';
import * as isBetween from 'dayjs/plugin/isBetween';
import * as isSameOrBefore from 'dayjs/plugin/isSameOrBefore';
import * as timezone from 'dayjs/plugin/timezone';
import * as utc from 'dayjs/plugin/utc';
import { toLower, trim } from 'lodash';
import { I18nService } from 'nestjs-i18n';
import {
  Brackets,
  EntityManager,
  Repository,
  SelectQueryBuilder,
  UpdateResult,
} from 'typeorm';
import {
  getDistance,
  parseLatLngLocation,
  promiseDelay1s,
  promiseDelay200ms,
  promiseDelay2s,
  promiseDelay5s,
} from '@common/utils/common';
import { Status } from '../bicycle/bicycle.constants';
import { ProtocolLock } from '../lock/lock.constant';
import { Log } from '../logs/entities/log.entity';
import { LogsService } from '../logs/logs.service';
import Organization from '../organization/entities/organization.entity';
import Admin from '@modules/admin/entities/admin.entity';
import { getLockCommand } from '@common/utils/lock-command';
import { EndRentDto } from './dto/end-rent.dto';
import { ListRentDto, SortByRent } from './dto/list-rent.dto';
import {
  ListRentTraceHistoryDto,
  SortByStateRentTrace,
} from './dto/list-renttrace-history.dto';
import {
  ListTrackingUserDto,
  SortByTracking,
} from './dto/list-tracking-user.dto';
import { ManualEndRentDto } from './dto/manual-end-rent.dto';
import { MyTripDto } from './dto/my-trip.dto';
import { RefundRentDto } from './dto/refund-rent.dto';
import { RentingDto } from './dto/renting.dto';
import { RentTrace } from './entities/rent-trace.entity';
import Rent from './entities/rent.entity';
import {
  MAX_RENT,
  PaymentStatus,
  RentStatus,
  StateBicycle,
  StateRent,
  StateRentTrace,
  StatusRentTrace,
} from './rent.constant';
import { SystemConfig } from '../system-config/entities/system-config.entity';
import { SocketGateway } from '@shared/socket/socket.gateway';
import { TicketStatus, TicketType } from '../ticket/ticket.constant';
import { ListAllRentCompletedDto } from './dto/list-all-rent-completed.dto';
import { LIST_IMEI_SETUP_BEACON } from '@common/constants/beacon';
import { getMessaging } from 'firebase-admin/messaging';
import Report from '../report/entities/report.entity';

dayjs.extend(isBetween);
dayjs.extend(isSameOrBefore);
dayjs.extend(utc);
dayjs.extend(timezone);

@Injectable()
export class RentService {
  private readonly logger = new Logger(RentService.name);

  constructor(
    @InjectRepository(Rent)
    private rentRepository: Repository<Rent>,
    private readonly i18n: I18nService,
    @Inject(forwardRef(() => StationService))
    private readonly stationService: StationService,
    private readonly ticketService: TicketService,
    @Inject(forwardRef(() => BicycleService))
    private readonly bicycleService: BicycleService,
    private readonly reportService: ReportService,
    @InjectEntityManager()
    private readonly userService: UserService,
    private readonly walletService: WalletService,
    private readonly httpService: HttpService,
    private readonly logsService: LogsService,
    @InjectRepository(RentTrace)
    private rentTraceRepo: Repository<RentTrace>,
    @Inject(RABBITMQ_CLIENT)
    private client: ClientProxy,
    private readonly socketGateway: SocketGateway,
  ) {}

  async createWithTransaction(
    entity: Rent,
    transactionManager: EntityManager,
  ): Promise<Rent> {
    return transactionManager.getRepository(Rent).save(entity);
  }

  async handleUpdate(
    id: number,
    payload: Partial<Rent>,
    transactionManager: EntityManager,
  ): Promise<UpdateResult> {
    return transactionManager.getRepository(Rent).update({ id }, payload);
  }

  /**
   * @param rent Thông tin chuyến đi
   * @param station Trạm xe người dùng trả xe
   * @param now dayjs().toISOString(); Example: 2022-06-24T03:23:42.887Z
   * @return
   */
  calculateJourney(rent: Rent, station: Station) {
    // Thời gian bắt đầu thuê xe/ trả xe
    const [hourCloseTime, minuteCloseTime]: string[] =
      station.closeTime.split(':');
    const timeRentStart = dayjs(rent.startTime).toDate();
    const timeRentEnd = dayjs().toDate();

    const ticket: Ticket = rent.ticket.ticket;
    const minuteOriginalTicket = ticket.minutesForOriginalPrice ?? 0;

    // Thời gian bắt buộc phải trả xe trong ngày
    const timeRentMustBeEnd = dayjs()
      .startOf('day')
      .subtract(7, 'hour')
      .add(Number(hourCloseTime), 'hour')
      .add(Number(minuteCloseTime), 'minute')
      .toDate();

    // Tổng phút xe đã đi
    const minuteRentGo = dayjs(timeRentEnd).diff(timeRentStart, 'minute');
    // Tổng phút còn lại của vé dùng
    const minuteRemainingTicket =
      minuteRentGo > minuteOriginalTicket
        ? 0
        : minuteOriginalTicket - minuteRentGo;
    // Tổng phút còn lại trước khi trạm đóng
    const minuteDiffNowAndStationClose = dayjs(timeRentMustBeEnd).diff(
      timeRentEnd,
      'minute',
    );
    // Số phút nợ cho phép
    const minuteRentOTAllow =
      minuteDiffNowAndStationClose > 0 ? minuteDiffNowAndStationClose : 0;
    // Số phút đi quá của vé
    const minuteRentOT =
      minuteRentGo > minuteOriginalTicket
        ? minuteRentGo - minuteOriginalTicket
        : 0;

    const minuteRentOTPrice = ticket.minutesForOverTimePrice;
    const priceForRentOT = ticket.overTimePrice;
    const priceRentOT =
      minuteRentOT > 0 && minuteRentOT > 0 && minuteRentOTPrice > 0
        ? Math.ceil(minuteRentOT / minuteRentOTPrice) * priceForRentOT
        : 0;

    return {
      totalMinutesGo: minuteRentGo,
      totalMinutesAllow: minuteRemainingTicket,
      firstOT: minuteRentOT,
      price: ticket.price,
      overTimePrice: priceRentOT,
      totalMinutesOTAllow: minuteRentOTAllow,
    };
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
        await getRepository(RentTrace).save(nRentTrace);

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
        await getRepository(RentTrace).save(nRentTrace);

        throw new BadRequestException(message);
      }
      stationEnd = await getRepository(Station).findOne({
        where: { id: gStationEndId },
      });
    }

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
        await getLockCommand({
          IMEI: lock.IMEI,
          httpService: this.httpService,
          command: '/beacon/search-again',
          method: 'get',
          isNewModel: true,
        });
        // position interval for end rent
        this.logger.log(
          `Emit [position_interval_endrent] IMEI: [${lock.IMEI || ''}]`,
        );
        this.client.emit('position_interval_endrent', {
          IMEI: lock.IMEI || '',
        });

        const systemConfig = await getRepository(SystemConfig).findOne({});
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
      const respCalculate = this.calculateJourney(rent, stationEnd);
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
        await getRepository(RentTrace).save(nRentTrace);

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
          await this.bicycleService.setLocked(bicycle, transactionManager);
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

      return result;
    } catch (error) {
      this.logger.error(error);
      console.log('🛑️ ~ Errors [endRent]:::', error);
      await this.rentRepository.update(
        {
          id: rent.id,
        },
        {
          status: rent.status,
        },
      );

      throw error;
    } finally {
      await getRepository(RentTrace).save(nRentTrace);
    }
  }

  rentWithCaculate(rent: Rent[]) {
    const result: Rent[] = rent.map((rent: Rent) => {
      try {
        const {
          price,
          overTimePrice,
          totalMinutesGo,
          firstOT,
          totalMinutesAllow,
          totalMinutesOTAllow,
        } = this.calculateJourney(rent, rent.stationStart);
        let stateRent: string;

        switch (rent.status) {
          case RentStatus.ACTIVE:
            stateRent = StateRent.ACTIVE;
            break;
          case RentStatus.TEMPORARY:
            stateRent = StateRent.TEMPORARY;
            break;
          case RentStatus.PENDING_RENT:
            stateRent = StateRent.PENDING_RENT;
            break;
          case RentStatus.PENDING_RETURN:
            stateRent = StateRent.PENDING_RETURN;
            break;
          default:
            stateRent = StateRent.ACTIVE;
            break;
        }

        const stateBicycle =
          rent?.bicycle?.status === Status.RENTAL
            ? StateBicycle.UNLOCKED
            : StateBicycle.LOCKED;

        return {
          ...rent,
          totalPrice: price + overTimePrice,
          overTimePrice,
          firstOT,
          totalMinutesAllow,
          totalMinutesOTAllow,
          totalMinutesGo,
          bicycle: rent?.bicycle,
          stateRent,
          stateBicycle,
        };
      } catch (error) {
        return rent;
      }
    });

    return result;
  }

  /**
   * List user rent and calculate minute go and price
   * @param query Get list user rent
   * @param user Get user from auth
   * @returns {List<Rent>}
   */
  async renting(query: RentingDto, user: User): Promise<List<Rent>> {
    const { page, limit, skip } = pageParams(query);

    const [data, total]: [Rent[], number] = await this.rentRepository
      .createQueryBuilder('rent')
      .leftJoinAndSelect('rent.bicycle', 'bicycle')
      .leftJoinAndSelect('bicycle.locks', 'locks')
      .leftJoinAndSelect('rent.ticket', 'ticket')
      .leftJoinAndSelect('ticket.ticket', 'ticket_ticket')
      .leftJoinAndSelect('rent.stationStart', 'stationStart')
      .leftJoinAndSelect('rent.user', 'user')
      .andWhere('user.id = :uId', { uId: user.id })
      .andWhere('rent.status IN (:...rStatus)', {
        rStatus: [
          RentStatus.ACTIVE,
          RentStatus.TEMPORARY,
          RentStatus.PENDING_RENT,
          RentStatus.PENDING_RETURN,
        ],
      })
      .orderBy('rent.id', 'DESC')
      .take(limit)
      .skip(skip)
      .getManyAndCount();

    const result = this.rentWithCaculate(data);

    return toList([result, total], page, limit);
  }

  async myTrip(query: MyTripDto, user: User): Promise<List<Rent>> {
    const { page, limit, skip } = pageParams(query);

    const [data, total]: [Rent[], number] =
      await this.rentRepository.findAndCount({
        where: { user: { id: user.id }, status: RentStatus.COMPLETED },
        order: { id: OrderBy.DESC },
        take: limit,
        skip,
        relations: [
          'stationStart',
          'stationEnd',
          'ticket',
          'ticket.ticket',
          'organization',
          'rating',
        ],
      });

    return toList([data, total], page, limit);
  }

  // ====== ADMIN ======
  async find(payload: ListRentDto, lang: string): Promise<List<Rent>> {
    const {
      sortBy = SortByRent.ID,
      orderBy = OrderBy.DESC,
      status,
      paymentStatus,
      fromStationId,
      toStationId,
      organizationId,
      ticketType, // loại vé
      fromDate,
      toDate,
      search, // số điện thoại
    } = payload;

    const { page, limit, skip } = pageParams(payload);

    let queryBuilder: SelectQueryBuilder<Rent> = this.rentRepository
      .createQueryBuilder('rent')
      .leftJoinAndSelect('rent.user', 'user')
      .leftJoinAndSelect('rent.bicycle', 'bicycle')
      .leftJoinAndSelect('bicycle.locks', 'locks')
      .leftJoinAndSelect('rent.stationStart', 'stationStart')
      .leftJoinAndSelect('rent.stationEnd', 'stationEnd')
      .leftJoinAndSelect('rent.ticket', 'ticketUser')
      .leftJoinAndSelect('ticketUser.ticket', 'ticket')
      .leftJoinAndSelect('rent.organization', 'organization')
      .leftJoinAndSelect('rent.bill', 'bill')
      .leftJoinAndSelect('rent.rating', 'rating');

    if (status) {
      queryBuilder = queryBuilder.andWhere('rent.status IN (:...rStatus)', {
        rStatus: typeof status !== 'string' ? status : [status],
      });
    }
    if (paymentStatus) {
      queryBuilder = queryBuilder.andWhere('rent.paymentStatus = :rPStatus', {
        rPStatus: paymentStatus,
      });
    }
    if (fromStationId) {
      queryBuilder = queryBuilder.andWhere('stationStart.id = :sStartId', {
        sStartId: Number(fromStationId),
      });
    }
    if (toStationId) {
      queryBuilder = queryBuilder.andWhere('stationEnd.id = :sEndId', {
        sEndId: Number(toStationId),
      });
    }
    const trimSearch = trim(search);
    if (trimSearch) {
      const lowerSearch = toLower(trimSearch);
      queryBuilder = queryBuilder.andWhere(
        new Brackets((qb) => {
          qb.where(
            'LOWER(user.identificationCode) LIKE :uSearch OR LOWER(bicycle.licensePlate) LIKE :uSearch OR LOWER(user.phone) LIKE :uSearch OR LOWER(locks.code) LIKE :uSearch OR LOWER(user.fullName) LIKE :uSearch',
            {
              uSearch: `%${lowerSearch}%`,
            },
          );
        }),
      );
    }
    if (organizationId) {
      const existOrganiztion = await getRepository(Organization).findOne({
        where: { id: organizationId },
      });
      if (!existOrganiztion) {
        const message: string = await this.i18n.t('organization.notFound', {
          lang,
        });

        throw new BadRequestException(message);
      }

      queryBuilder = queryBuilder.andWhere('organization.id = :oId', {
        oId: organizationId,
      });
    }
    if (ticketType) {
      queryBuilder = queryBuilder.andWhere('ticket.type = :tType', {
        tType: ticketType,
      });
    }
    if (fromDate && toDate) {
      const from = dayjs(fromDate).startOf('day').format('YYYY-MM-DD HH:mm:ss');
      const to = dayjs(toDate).startOf('day').format('YYYY-MM-DD HH:mm:ss');

      queryBuilder = queryBuilder.andWhere(
        'rent.createdAt >= :rFrom AND rent.createdAt <= :rTo',
        { rFrom: from, rTo: to },
      );
    }

    const [data, total]: [Rent[], number] = await queryBuilder
      .select([
        'rent',
        'user',
        'bicycle',
        'locks',
        'stationStart',
        'stationEnd',
        'ticketUser.id',
        'ticket',
        'organization',
        'bill',
        'rating',
      ])
      .take(limit)
      .skip(skip)
      .orderBy(`rent.${sortBy}`, orderBy)
      .addOrderBy('bill.id', 'DESC')
      .getManyAndCount();

    const result = this.rentWithCaculate(data);

    return toList([result, total], page, limit);
  }

  async findOne(id: number, lang: string): Promise<Rent> {
    const rent: Rent = await this.rentRepository
      .createQueryBuilder('rent')
      .select([
        'rent',
        'user',
        'bicycle.id',
        'bicycle.licensePlate',
        'bicycle.name',
        'ticket.id',
        'ticket.status',
        'tickets',
        'stationStart.id',
        'stationStart.name',
        'stationStart.lat',
        'stationStart.long',
        'stationEnd.id',
        'stationEnd.name',
        'stationEnd.lat',
        'stationEnd.long',
        'rating',
        'tracking.id',
        'tracking.createdAt',
        'tracking.lat',
        'tracking.long',
      ])
      .leftJoin('rent.user', 'user')
      .leftJoin('rent.bicycle', 'bicycle')
      .leftJoin('rent.ticket', 'ticket')
      .leftJoin('ticket.ticket', 'tickets')
      .leftJoin('rent.stationStart', 'stationStart')
      .leftJoin('rent.stationEnd', 'stationEnd')
      .leftJoin('rent.rating', 'rating')
      .leftJoin('rent.tracking', 'tracking')
      .where('rent.id = :rId', { rId: id })
      .getOne();

    if (!rent) {
      const message: string = await this.i18n.t('rent.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    return rent;
  }

  async findTrackingByUser(id: number, lang: string) {
    const rent = await this.rentRepository
      .createQueryBuilder('rent')
      .select([
        'rent',
        'user',
        'tracking.id',
        'tracking.createdAt',
        'tracking.lat',
        'tracking.long',
      ])
      .leftJoin('rent.user', 'user')
      .leftJoin('rent.tracking', 'tracking')
      .where('rent.id = :rId', { rId: id })
      .orderBy(`tracking.id`, 'DESC')
      .getOne();
    if (!rent) {
      const message: string = await this.i18n.t('rent.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    return rent;
  }

  async findByCondition(condition: Record<string, any>): Promise<Rent> {
    return await this.rentRepository.findOne({
      where: condition,
      relations: ['bicycle'],
    });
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

    const respCalculate = this.calculateJourney(existRent, existStationEnd);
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
        await this.bicycleService.setLocked(bicycle, transactionManager);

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

    return result;
  }

  /**
   * @WHAT : hoàn tiền chuyến đi
   */
  async refundRent(rentId: number, payload: RefundRentDto) {
    const { description } = payload;

    try {
      const rent = await getRepository(Rent).findOne({
        where: { id: rentId },
        relations: ['bill', 'user', 'ticket', 'ticket.ticket'],
        order: { bill: 'DESC' },
      });

      if (!rent) {
        throw new BadRequestException('Không tìm thấy chuyến đi');
      }

      const billRent = rent.bill.filter(
        (b) => b.action === BillAction.PAY_RENT,
      )[0];
      const refundBill = rent.bill.filter(
        (b) => b.action === BillAction.REFUND,
      )[0];
      if (!billRent)
        throw new BadRequestException('Không tìm thấy hoá đơn thuê xe');

      if (rent.status === RentStatus.REFUND || refundBill)
        throw new BadRequestException('Chuyến đi đã hoàn tiền');

      if (rent.status === RentStatus.CANCELLED)
        throw new BadRequestException('Chuyến đi đã huỷ bỏ');

      const gUser = rent.user;
      const ticketUser = rent.ticket;
      if (rent.status === RentStatus.COMPLETED) {
        await this.rentRepository.manager.transaction(
          async (transactionManager: EntityManager) => {
            // tao bill: REFUND
            const nBill = new Bill();
            nBill.amount = billRent.points;
            nBill.points = billRent.points;
            nBill.action = BillAction.REFUND;
            nBill.userId = gUser.id;
            nBill.description = trim(description) || null;
            nBill.rentId = rent.id;
            await transactionManager.getRepository(Bill).save(nBill);

            // lock + atomic refund credit (was read-modify-write)
            await this.walletService.lockWallet(transactionManager, gUser.id);
            await this.walletService.adjust(transactionManager, gUser.id, {
              points: Number(billRent.points),
            });

            await transactionManager.getRepository(Rent).update(
              {
                id: rent.id,
              },
              {
                status: RentStatus.REFUND,
              },
            );

            if (ticketUser.ticket.type === TicketType.DAY) {
              ticketUser.status = TicketStatus.NOT_USED;
              ticketUser.startTime = null;
              ticketUser.endTime = null;
              await transactionManager
                .getRepository(TicketUser)
                .save(ticketUser);
            } else {
              ticketUser.status = TicketStatus.CANCELLED;
              await transactionManager
                .getRepository(TicketUser)
                .save(ticketUser);
            }
          },
        );
      } else {
        await this.rentRepository.manager.transaction(
          async (transactionManager: EntityManager) => {
            const nBill = new Bill();
            nBill.amount = ticketUser.ticket.price;
            nBill.points = ticketUser.ticket.price;
            nBill.action = BillAction.REFUND;
            nBill.userId = gUser.id;
            nBill.description = trim(description) || null;
            nBill.rentId = rent.id;
            await transactionManager.getRepository(Bill).save(nBill);

            // lock + atomic refund credit (was read-modify-write)
            await this.walletService.lockWallet(transactionManager, gUser.id);
            await this.walletService.adjust(transactionManager, gUser.id, {
              points: Number(ticketUser.ticket.price),
            });

            rent.status = RentStatus.REFUND;
            await transactionManager.getRepository(Rent).save(rent);

            if (ticketUser.ticket.type === TicketType.DAY) {
              ticketUser.status = TicketStatus.NOT_USED;
              ticketUser.startTime = null;
              ticketUser.endTime = null;
              await transactionManager
                .getRepository(TicketUser)
                .save(ticketUser);
            } else {
              ticketUser.status = TicketStatus.CANCELLED;
              await transactionManager
                .getRepository(TicketUser)
                .save(ticketUser);
            }
          },
        );
      }

      return true;
    } catch (error) {
      throw error;
    }
  }

  async remove(id: number, lang: string): Promise<boolean> {
    await this.findOne(id, lang);
    try {
      const resp = await this.rentRepository.update(
        { id },
        { deletedAt: dayjs().toDate() },
      );
      if (!resp.affected) return false;

      return true;
    } catch (error) {
      return false;
    }
  }

  async checkMaxRent(user: User): Promise<boolean> {
    const rented: number = await this.rentRepository
      .createQueryBuilder('rent')
      .where('rent.status IN (:...rStatus)', {
        rStatus: [RentStatus.ACTIVE, RentStatus.TEMPORARY],
      })
      .andWhere('rent.userId = :uId', { uId: user.id })
      .getCount();

    return rented >= MAX_RENT ? true : false;
  }

  async checkBicycleIsRented(bicycleId: number) {
    const renting = await this.rentRepository
      .createQueryBuilder('rent')
      .leftJoinAndSelect('rent.bicycle', 'bicycle')
      .andWhere('rent.status IN (:...rStatus)', {
        rStatus: [
          RentStatus.ACTIVE,
          RentStatus.PENDING_RENT,
          RentStatus.PENDING_RETURN,
          RentStatus.TEMPORARY,
        ],
      })
      .andWhere('bicycle.id = :bId', { bId: bicycleId })
      .orderBy('rent.id', 'DESC')
      .getOne();

    return renting || null;
  }

  // rent trace
  async listRentTraceHistory(rentId: number, query: ListRentTraceHistoryDto) {
    const {
      sortBy = SortByStateRentTrace.ID,
      orderBy = OrderBy.DESC,
      fromDate,
      toDate,
      rentState,
      status,
    } = query;

    const { page, limit, skip } = pageParams(query);

    let queryBuilder: SelectQueryBuilder<RentTrace> = this.rentTraceRepo
      .createQueryBuilder('rentTrace')
      .leftJoinAndSelect('rentTrace.rent', 'rent')
      .leftJoinAndSelect('rentTrace.user', 'user')
      .leftJoinAndSelect('rentTrace.bicycle', 'bicycle')
      .leftJoinAndSelect('rentTrace.lock', 'lock')
      .andWhere('rent.id = :rId', { rId: rentId });

    if (fromDate && toDate) {
      queryBuilder = queryBuilder.andWhere(
        'rentTrace.start_time > :fDate AND rentTrace.start_time <= :tDate',
        {
          fDate: dayjs(fromDate).toDate(),
          tDate: dayjs(toDate).toDate(),
        },
      );
    }
    if (rentState) {
      queryBuilder = queryBuilder.andWhere('rentTrace.state = :rState', {
        rState: rentState,
      });
    }
    if (status) {
      queryBuilder = queryBuilder.andWhere('rentTrace.status = :rStatus', {
        rStatus: status,
      });
    }

    const [data, total]: [RentTrace[], number] = await queryBuilder
      .take(limit)
      .skip(skip)
      .orderBy(`rentTrace.${sortBy}`, orderBy)
      .getManyAndCount();

    return toList([data, total], page, limit);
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
        await getLockCommand({
          command: '/unlock',
          IMEI: lock.IMEI,
          httpService: this.httpService,
          method: 'post',
          isNewModel: true,
        });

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
        const systemConfig = await getRepository(SystemConfig).findOne({});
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
          const ticketUser = rent.ticket;
          const amount = ticketUser.ticket.price;
          const gUser = rent.user;
          await this.rentRepository.manager.transaction(
            async (transactionManager: EntityManager) => {
              const nBill = new Bill();
              nBill.amount = amount;
              nBill.points = amount;
              nBill.action = BillAction.CANCEL_PENDING_RENT;
              nBill.userId = gUser.id;
              nBill.rentId = rent.id;
              nBill.transactionType = TransactionType.REVENUE;
              nBill.ticket_price = amount;
              await transactionManager.getRepository(Bill).save(nBill);

              await transactionManager
                .getRepository(Rent)
                .update({ id: rent.id }, { status: RentStatus.CANCELLED });

              // lock + atomic refund credit (was read-modify-write)
              await this.walletService.lockWallet(transactionManager, gUser.id);
              await this.walletService.adjust(transactionManager, gUser.id, {
                points: Number(amount),
              });

              // update ticket user
              if (ticketUser.ticket.type === TicketType.DAY) {
                ticketUser.status = TicketStatus.NOT_USED;
                ticketUser.startTime = null;
                await transactionManager
                  .getRepository(TicketUser)
                  .save(ticketUser);
              }

              if (ticketUser.ticket.type === TicketType.BLOCK) {
                ticketUser.status = TicketStatus.CANCELLED;
                await transactionManager
                  .getRepository(TicketUser)
                  .save(ticketUser);
              }
            },
          );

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
}
