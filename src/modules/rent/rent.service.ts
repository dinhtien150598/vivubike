import { getRepository } from '@common/utils/legacy-repository';
import { BillAction } from '@modules/bill/bill.constant';
import Bill from '@modules/bill/entities/bill.entity';
import { GetLogHistoryDto } from '@modules/bicycle/dto/get-log-history.dto';
import Station from '@modules/station/entities/station.entity';
import Ticket from '@modules/ticket/entities/ticket.entity';
import TicketUser from '@modules/ticket/entities/ticketUser.entity';
import User from '@modules/user/entities/user.entity';
import { WalletService } from '@modules/user/wallet.service';
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { List } from '@common/utils/list-response';
import { OrderBy } from '@common/utils/order-by';
import { pageParams, toList } from '@common/utils/pagination';
import * as dayjs from 'dayjs';
import * as timezone from 'dayjs/plugin/timezone';
import * as utc from 'dayjs/plugin/utc';
import { toLower, trim } from 'lodash';
import { I18nService } from 'nestjs-i18n';
import {
  Brackets,
  Between,
  EntityManager,
  Repository,
  SelectQueryBuilder,
} from 'typeorm';
import { Status } from '../bicycle/bicycle.constants';
import Organization from '../organization/entities/organization.entity';
import { ListRentDto, SortByRent } from './dto/list-rent.dto';
import {
  ListRentTraceHistoryDto,
  SortByStateRentTrace,
} from './dto/list-renttrace-history.dto';
import {
  ListTrackingUserDto,
  SortByTracking,
} from './dto/list-tracking-user.dto';
import { MyTripDto } from './dto/my-trip.dto';
import { RefundRentDto } from './dto/refund-rent.dto';
import { RentingDto } from './dto/renting.dto';
import { RentTrace } from './entities/rent-trace.entity';
import Rent from './entities/rent.entity';
import { MAX_RENT, RentStatus, StateBicycle, StateRent } from './rent.constant';
import { TicketStatus, TicketType } from '../ticket/ticket.constant';
import { TripStateService } from './trip-state.service';

dayjs.extend(utc);
dayjs.extend(timezone);

/**
 * Rent records, pricing and admin queries. The trip lifecycle
 * orchestration (start/end/cancel/manual-end/telemetry) moved to
 * TripService in this module.
 */
@Injectable()
export class RentService {
  constructor(
    @InjectRepository(Rent)
    private rentRepository: Repository<Rent>,
    private readonly i18n: I18nService,
    private readonly walletService: WalletService,
    @InjectRepository(RentTrace)
    private rentTraceRepo: Repository<RentTrace>,
    private readonly tripStateService: TripStateService,
  ) {}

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
      // Task 2.6 — chuyến vé tháng: phần trong hạn miễn phí (base 0,
      // khớp bill PAY_RENT ticket_price = 0); overtime giữ nguyên math.
      price: ticket.type === TicketType.MONTH ? 0 : ticket.price,
      overTimePrice: priceRentOT,
      totalMinutesOTAllow: minuteRentOTAllow,
    };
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

  async getLogHistoryForBicycle(bicycleId: number, query: GetLogHistoryDto) {
    const { fromDate, toDate } = query;

    const { page, limit, skip } = pageParams(query);

    const [data, total]: [RentTrace[], number] =
      await this.rentTraceRepo.findAndCount({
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

  /**
   * @WHAT : hoàn tiền chuyến đi
   */
  async refundRent(rentId: number, payload: RefundRentDto) {
    const { description } = payload;

    try {
      const rent = await this.rentRepository.findOne({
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

            this.tripStateService.assertTripTransition(
              rent.status,
              RentStatus.REFUND,
            );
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

            this.tripStateService.assertTripTransition(
              rent.status,
              RentStatus.REFUND,
            );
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
}
