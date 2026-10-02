import {
  BillAction,
  BillType,
  TransactionType,
} from '@modules/bill/bill.constant';
import Bill from '@modules/bill/entities/bill.entity';
import User from '@modules/user/entities/user.entity';
import { UserService } from '@modules/user/user.service';
import { WalletService } from '@modules/user/wallet.service';
import {
  BadRequestException,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';
import { InjectEntityManager, InjectRepository } from '@nestjs/typeorm';
import { List } from '@common/utils/list-response';
import { OrderBy } from '@common/utils/order-by';
import { pageParams, toList } from '@common/utils/pagination';
import * as dayjs from 'dayjs';
import { trim } from 'lodash';
import { I18nService } from 'nestjs-i18n';
import {
  Between,
  EntityManager,
  FindOperator,
  QueryRunner,
  Repository,
  UpdateResult,
} from 'typeorm';
import { BuyTicketDto } from './dto/buy-ticket.dto';
import { MyTicketDto } from './dto/my-ticket.dto';
import { UpdateTicketDto } from './dto/update-ticket.dto';
import Ticket from './entities/ticket.entity';
import TicketUser from './entities/ticketUser.entity';
import {
  MONTH_PASS_DURATION_DAYS,
  TicketStatus,
  TicketType,
} from './ticket.constant';
import * as utc from 'dayjs/plugin/utc';
import * as timezone from 'dayjs/plugin/timezone';
import { BIKE_DATABASE } from '@common/utils/common';
dayjs.extend(utc);
dayjs.extend(timezone);

const tz = 'Asia/Ho_Chi_Minh';

@Injectable()
export class TicketService {
  private readonly logger = new Logger(TicketService.name);

  constructor(
    @InjectRepository(Ticket)
    private ticketRepository: Repository<Ticket>,
    @InjectRepository(TicketUser)
    private ticketUserRepository: Repository<TicketUser>,
    private readonly i18n: I18nService,
    @InjectEntityManager()
    private entityManager: EntityManager,
    private readonly userService: UserService,
    private readonly walletService: WalletService,
  ) {}

  async createTicketUser(entity: TicketUser): Promise<TicketUser> {
    return this.ticketUserRepository.save(entity);
  }

  async find(): Promise<List<Ticket>> {
    const [data, total]: [Ticket[], number] =
      await this.ticketRepository.findAndCount({ order: { id: OrderBy.DESC } });

    return {
      data,
      page: 1,
      pageSize: total,
      total,
      totalPage: 1,
    };
  }

  async findOne(id: number, lang: string): Promise<Ticket> {
    const ticket: Ticket = await this.ticketRepository.findOne({
      where: { id },
    });

    if (!ticket) {
      const message: string = await this.i18n.t('ticket.notFound', { lang });

      throw new BadRequestException(message);
    }

    return ticket;
  }

  async findByType(type: TicketType, lang: string): Promise<Ticket> {
    const ticket: Ticket = await this.ticketRepository.findOne({
      where: { type },
    });

    if (!ticket) {
      const message: string = await this.i18n.t('ticket.notFound', { lang });

      throw new BadRequestException(message);
    }

    return ticket;
  }

  async update(
    id: number,
    {
      name,
      description,
      price,
      minutesForOriginalPrice,
      overTimePrice,
      minutesForOverTimePrice,
    }: UpdateTicketDto,
    lang: string,
  ): Promise<Ticket> {
    const ticket: Ticket = await this.findOne(id, lang);

    ticket.name = trim(name);
    ticket.description = trim(description);
    ticket.price = +price;
    ticket.minutesForOriginalPrice = +minutesForOriginalPrice;
    ticket.overTimePrice = +overTimePrice;
    ticket.minutesForOverTimePrice = +minutesForOverTimePrice;

    return await this.ticketRepository.save(ticket);
  }

  /**
   * Ticket User
   */

  async myTicket(query: MyTicketDto, user: User): Promise<List<TicketUser>> {
    const { status, orderBy = OrderBy.DESC } = query;

    const { page, limit, skip } = pageParams(query);

    const startDate: string = dayjs().subtract(3, 'month').toISOString();
    const endDate: string = dayjs().toISOString();

    const filters: {
      user: { id: number };
      createdAt: FindOperator<Date>;
      // ticket: { type: TicketType };
      status?: TicketStatus;
    } = {
      user: { id: user.id },
      createdAt: Between(startDate as any, endDate as any),
      // ticket: { type: TicketType.DAY },
    };

    if (status) {
      filters.status = status;
    }

    const [data, total]: [TicketUser[], number] =
      await this.ticketUserRepository.findAndCount({
        where: filters,
        relations: ['ticket'],
        order: { id: orderBy },
        take: limit,
        skip,
      });

    return toList([data, total], page, limit);
  }

  /**
   * Task 2.6 — mua vé (trước đây là buyTicketDay chỉ phục vụ vé DAY).
   *  - DAY: multiplicity như cũ — quantity vé NOT_USED, kích hoạt khi unlock.
   *  - MONTH: chỉ mua quantity = 1, kích hoạt NGAY khi mua (status USED,
   *    startTime = now, endTime = now + 30 ngày). Pass KHÔNG tiêu thụ
   *    per-ride — startRent chỉ gắn rent vào pass đang hiệu lực.
   */
  async buyTicket(
    { quantity, ticketType = TicketType.DAY }: BuyTicketDto,
    user: User,
    lang: string,
  ): Promise<TicketUser[]> {
    if (ticketType === TicketType.MONTH && quantity > 1) {
      const message: string = await this.i18n.t('ticket.monthQuantityOne', {
        lang,
      });

      throw new BadRequestException(message);
    }

    const ticket = await this.ticketRepository.findOne({
      where: { type: ticketType },
    });

    if (!ticket) {
      const message: string = await this.i18n.t('ticket.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }
    const getUser: User = await this.userService.findByCondition({
      id: user.id,
    });

    const points: number = getUser.points || 0;
    const ticketPrice: number = ticket.price * quantity;
    if (points < ticketPrice) {
      const message: string = await this.i18n.t('ticket.enoughPoint', {
        lang,
      });

      throw new BadRequestException(message);
    }

    return this.ticketRepository.manager
      .transaction(async (transactionManager: EntityManager) => {
        // Tạo hóa đơn thanh toán
        const nBill: Bill = new Bill();
        nBill.amount = -ticketPrice;
        nBill.action =
          ticketType === TicketType.MONTH
            ? BillAction.BUY_TICKET_MONTH
            : BillAction.BUY_TICKET_DAY;
        nBill.type = BillType.BALANCE;
        nBill.user = getUser;

        await transactionManager.getRepository(Bill).save(nBill);
        await this.walletService.adjust(transactionManager, user.id, {
          points: -ticketPrice,
        });

        const nTickets: TicketUser[] = new Array(quantity).fill('').map(() => {
          const nTicketUser: TicketUser = new TicketUser();

          nTicketUser.ticket = ticket;
          nTicketUser.user = user;

          // Vé tháng kích hoạt ngay khi mua — mốc hết hạn 30 ngày.
          // paidPrice để null: giá mua nằm trên Bill BUY_TICKET_MONTH,
          // không phải lần trừ per-rent (cùng ngữ nghĩa vé DAY mua trước).
          if (ticketType === TicketType.MONTH) {
            const now = dayjs();
            nTicketUser.status = TicketStatus.USED;
            nTicketUser.startTime = now.toDate();
            nTicketUser.endTime = now
              .add(MONTH_PASS_DURATION_DAYS, 'day')
              .toDate();
          }

          return nTicketUser;
        });

        const ticketUser = await transactionManager
          .getRepository(TicketUser)
          .save(nTickets);

        return ticketUser;
      })
      .catch(async (err) => {
        if (err?.status === HttpStatus.BAD_REQUEST) {
          throw err;
        } else {
          const message: string = await this.i18n.t('bill.errorCreate', {
            lang,
          });

          throw new BadRequestException(message);
        }
      });
  }

  /**
   * Task 2.6 — vé tháng đang hiệu lực của user: TicketUser type MONTH,
   * status USED, endTime (mốc 30 ngày kể từ lúc mua) chưa qua. Nếu user
   * có nhiều pass còn hạn thì ưu tiên pass xa hạn nhất (endTime DESC).
   * Không tiêu thụ pass này — startRent chỉ gắn rent vào nó.
   */
  async findActiveMonthPass(userId: number): Promise<TicketUser | null> {
    return this.ticketUserRepository
      .createQueryBuilder('ticketUser')
      .leftJoinAndSelect('ticketUser.ticket', 'ticket')
      .andWhere('ticket.type = :tType', { tType: TicketType.MONTH })
      .andWhere('ticketUser.userId = :uId', { uId: userId })
      .andWhere('ticketUser.status = :tuStatus', {
        tuStatus: TicketStatus.USED,
      })
      .andWhere('ticketUser.endTime > :now', { now: dayjs().toDate() })
      .orderBy('ticketUser.endTime', 'DESC')
      .getOne();
  }

  async useTicket(
    ticketUser: TicketUser,
    transactionManager: EntityManager,
  ): Promise<TicketUser> {
    ticketUser.startTime = dayjs().toDate();

    return transactionManager.getRepository(TicketUser).save(ticketUser);
  }

  async useTicketUser(
    ticketUser: TicketUser,
    user: User,
    transactionManager: EntityManager,
    /**
     * Task 2.1 — coupon-discounted charge for a NEW BLOCK ticket
     * (coupon redemption path only). Undefined = full price, the
     * pre-coupon behavior. The BUY_TICKET_BLOCK bill records this as
     * amount/points/ticket_price.
     */
    blockPaidPrice?: number,
  ): Promise<TicketUser> {
    let saveTicketUser: TicketUser;
    if (!ticketUser) {
      const ticketBlock = await this.ticketRepository.findOne({
        where: { type: TicketType.BLOCK },
      });

      const paidPrice = blockPaidPrice ?? ticketBlock.price;

      const nTicketUser = new TicketUser();
      nTicketUser.ticket = ticketBlock;
      nTicketUser.user = user;
      nTicketUser.status = TicketStatus.USED;
      nTicketUser.startTime = dayjs().toDate();
      nTicketUser.paidPrice = paidPrice;

      const nBill = new Bill();
      nBill.user = user;
      nBill.action = BillAction.BUY_TICKET_BLOCK;
      nBill.amount = paidPrice;
      nBill.points = paidPrice;
      nBill.ticket_price = paidPrice;
      nBill.type = BillType.BALANCE;
      nBill.transactionType = TransactionType.REVENUE;
      await transactionManager.getRepository(Bill).save(nBill);

      saveTicketUser = await transactionManager
        .getRepository(TicketUser)
        .save(nTicketUser);

      return saveTicketUser;
    } else {
      ticketUser.status = TicketStatus.USED;
      ticketUser.startTime = dayjs().toDate();

      saveTicketUser = await transactionManager
        .getRepository(TicketUser)
        .save(ticketUser);

      return saveTicketUser;
    }
  }

  async setEndTime(ticketUser: TicketUser, transactionManager: EntityManager) {
    // Task 2.6 — vé tháng KHÔNG set endTime khi kết thúc chuyến đi:
    // endTime của pass là mốc hết hạn 30 ngày kể từ lúc mua, ghi đè sẽ
    // cắt ngắn cửa sổ hiệu lực của pass. Overtime vẫn được tính riêng
    // trong endRent (calculateJourney). Chặn ở đây để mọi đường kết thúc
    // chuyến (endRent / manualEndRent / systemEndOvertime) đều an toàn.
    if (ticketUser?.ticket?.type === TicketType.MONTH) {
      return;
    }

    const timeNow = dayjs().toDate();

    return transactionManager.getRepository(TicketUser).update(
      {
        id: ticketUser.id,
      },
      {
        endTime: timeNow,
      },
    );
  }

  async findTicketDayUser(user: User): Promise<TicketUser> {
    const startDate = dayjs()
      // .add(7, 'hour')
      .startOf('day')
      .subtract(7, 'hour')
      .toDate();
    const endDate = dayjs()
      .add(7, 'hour')
      .endOf('day')
      .subtract(7, 'hour')
      .toDate();

    const ticketUser = await this.ticketUserRepository
      .createQueryBuilder('ticketUser')
      .leftJoinAndSelect('ticketUser.ticket', 'ticket')
      .andWhere('ticket.type = :tType', { tType: TicketType.DAY })
      .andWhere('ticketUser.userId = :uId', { uId: user.id })
      .andWhere('ticketUser.status = :tuStatus', {
        tuStatus: TicketStatus.NOT_USED,
      })
      .andWhere('ticketUser.startTime IS NULL')
      .andWhere('ticketUser.createdAt >= :startDate', { startDate })
      // .andWhere('ticketUser.createdAt <= :endDate', { endDate })
      .getOne();

    return ticketUser;
  }
}
