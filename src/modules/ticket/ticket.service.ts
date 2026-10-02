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
  BLOCK_PASS_WINDOW_HOURS,
  MONTH_PASS_DURATION_DAYS,
  TicketStatus,
  TicketType,
} from './ticket.constant';
import * as utc from 'dayjs/plugin/utc';
import * as timezone from 'dayjs/plugin/timezone';
import { BIKE_DATABASE } from '@common/utils/common';
import { IsNull } from 'typeorm';
dayjs.extend(utc);
dayjs.extend(timezone);

const tz = 'Asia/Ho_Chi_Minh';

/**
 * Ticket-flow redesign 2026-10-02 — cuối "ngày hôm nay" theo giờ VN
 * (23:59:59). App chạy TZ=UTC: nửa đêm VN hôm nay = (now + 7h) làm tròn
 * xuống đầu ngày UTC, rồi trừ về 7h. Neo theo now + 7h (KHÔNG phải
 * startOf('day') − 7h kiểu cũ) vì trong khung 00:00–07:00 sáng VN
 * (17:00–24:00 UTC) cách cũ rơi về VN day của HÔM QUA.
 */
export function endOfTodayVn(): Date {
  return dayjs()
    .add(7, 'hour')
    .startOf('day')
    .subtract(7, 'hour')
    .add(1, 'day')
    .subtract(1, 'second')
    .toDate();
}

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
   * Ticket-flow redesign 2026-10-02 — mua vé: cả 3 loại đều là PASS
   * dùng KHÔNG GIỚI HẠN số chuyến trong cửa sổ hiệu lực (không còn
   * tiêu thụ per-ride).
   *  - DAY: kích hoạt ngay khi mua — status USED, startTime = now,
   *    endTime = cuối ngày hôm nay (23:59:59 giờ VN). Bill
   *    BUY_TICKET_DAY + trừ điểm ngay. quantity giữ nguyên nghĩa nhân
   *    bản (mỗi row là 1 vé ngày của chính user mua).
   *  - BLOCK: vé "theo ca" CHƯA KÍCH HOẠT — status USED, startTime =
   *    endTime = null; mua KHÔNG trừ điểm, KHÔNG tạo bill. Kích hoạt
   *    (cửa sổ 4h + Bill BUY_TICKET_BLOCK + trừ điểm) tại lần mở khóa
   *    đầu tiên — xem activateBlockPass.
   *  - MONTH: như cũ — mua quantity = 1, kích hoạt ngay 30 ngày.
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

    // BLOCK chỉ "đặt" vé chưa kích hoạt — tiền trừ tại lần unlock đầu
    // (activateBlockPass), nên không có check điểm và không có bill ở đây.
    const chargeNow = ticketType !== TicketType.BLOCK;

    const points: number = getUser.points || 0;
    const ticketPrice: number = ticket.price * quantity;
    if (chargeNow && points < ticketPrice) {
      const message: string = await this.i18n.t('ticket.enoughPoint', {
        lang,
      });

      throw new BadRequestException(message);
    }

    return this.ticketRepository.manager
      .transaction(async (transactionManager: EntityManager) => {
        if (chargeNow) {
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
        }

        const now = dayjs();
        const nTickets: TicketUser[] = new Array(quantity).fill('').map(() => {
          const nTicketUser: TicketUser = new TicketUser();

          nTicketUser.ticket = ticket;
          nTicketUser.user = user;

          if (ticketType === TicketType.MONTH) {
            // Vé tháng kích hoạt ngay khi mua — mốc hết hạn 30 ngày
            // kể từ lúc mua.
            nTicketUser.status = TicketStatus.USED;
            nTicketUser.startTime = now.toDate();
            nTicketUser.endTime = now
              .add(MONTH_PASS_DURATION_DAYS, 'day')
              .toDate();
          } else if (ticketType === TicketType.DAY) {
            // Vé ngày kích hoạt ngay khi mua — hết hạn cuối hôm nay
            // (23:59:59 giờ VN).
            nTicketUser.status = TicketStatus.USED;
            nTicketUser.startTime = now.toDate();
            nTicketUser.endTime = endOfTodayVn();
          } else {
            // Vé BLOCK chưa kích hoạt: startTime/endTime null — điền
            // tại lần mở khóa đầu tiên (activateBlockPass).
            nTicketUser.status = TicketStatus.USED;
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
   * Ticket-flow redesign 2026-10-02 — pass đang hiệu lực của user theo
   * loại vé (tổng quát hóa findActiveMonthPass): TicketUser đúng loại,
   * status USED, endTime (cửa sổ hiệu lực) chưa qua. Ưu tiên pass xa
   * hạn nhất (endTime DESC). Pass KHÔNG bị tiêu thụ — startRent chỉ gắn
   * rent vào nó (unlimited unlocks trong cửa sổ).
   */
  async findActivePass(
    userId: number,
    type: TicketType,
  ): Promise<TicketUser | null> {
    return this.ticketUserRepository
      .createQueryBuilder('ticketUser')
      .leftJoinAndSelect('ticketUser.ticket', 'ticket')
      .andWhere('ticket.type = :tType', { tType: type })
      .andWhere('ticketUser.userId = :uId', { uId: userId })
      .andWhere('ticketUser.status = :tuStatus', {
        tuStatus: TicketStatus.USED,
      })
      .andWhere('ticketUser.endTime > :now', { now: dayjs().toDate() })
      .orderBy('ticketUser.endTime', 'DESC')
      .getOne();
  }

  /**
   * Ticket-flow redesign 2026-10-02 — kích hoạt vé BLOCK tại lần mở
   * khóa ĐẦU TIÊN (chạy trong transaction của startRent):
   *  - Ưu tiên vé "đặt trước": TicketUser BLOCK đã mua qua /ticket/buy
   *    (status USED, startTime null) — claim bằng conditional update
   *    (startTime IS NULL) để hai unlock đồng thời không dùng chung vé;
   *    thua claim thì rơi xuống tạo vé mới.
   *  - Không có vé đặt trước → tạo vé mới (unlock-then-pay như cũ).
   * Cả hai đường: set cửa sổ now → now + 4h, ghi paidPrice (giá ĐÃ trừ,
   * đã gồm coupon nếu có) và bill BUY_TICKET_BLOCK. Việc trừ điểm ví
   * nằm ở startRent (lockWallet + adjust) — cùng transaction.
   */
  async activateBlockPass(
    user: User,
    transactionManager: EntityManager,
    /**
     * Task 2.1 — coupon-discounted charge (coupon redemption path only).
     * Undefined = full price.
     */
    blockPaidPrice?: number,
  ): Promise<TicketUser> {
    const ticketBlock = await transactionManager
      .getRepository(Ticket)
      .findOne({ where: { type: TicketType.BLOCK } });

    const paidPrice = blockPaidPrice ?? ticketBlock.price;
    const now = dayjs();
    const startTime = now.toDate();
    const endTime = now.add(BLOCK_PASS_WINDOW_HOURS, 'hour').toDate();

    // claim vé đã mua chưa kích hoạt (startTime còn null)
    const candidate: TicketUser | null = await transactionManager
      .getRepository(TicketUser)
      .findOne({
        where: {
          userId: user.id,
          status: TicketStatus.USED,
          startTime: IsNull(),
          ticket: { type: TicketType.BLOCK },
        },
        relations: ['ticket'],
        order: { id: 'ASC' },
      });

    if (candidate) {
      const claim = await transactionManager
        .getRepository(TicketUser)
        .update({ id: candidate.id, startTime: IsNull() } as any, {
          startTime,
          endTime,
          paidPrice,
        });
      if (claim.affected) {
        candidate.startTime = startTime;
        candidate.endTime = endTime;
        candidate.paidPrice = paidPrice;
        await this.saveBlockActivationBill(user, paidPrice, transactionManager);
        return candidate;
      }
      // thua race claim → rơi xuống tạo vé mới
    }

    const nTicketUser = new TicketUser();
    nTicketUser.ticket = ticketBlock;
    nTicketUser.user = user;
    nTicketUser.status = TicketStatus.USED;
    nTicketUser.startTime = startTime;
    nTicketUser.endTime = endTime;
    nTicketUser.paidPrice = paidPrice;
    const created = await transactionManager
      .getRepository(TicketUser)
      .save(nTicketUser);
    await this.saveBlockActivationBill(user, paidPrice, transactionManager);
    return created;
  }

  /** Bill BUY_TICKET_BLOCK của lần kích hoạt (giá đã trừ nếu có coupon). */
  private async saveBlockActivationBill(
    user: User,
    paidPrice: number,
    transactionManager: EntityManager,
  ): Promise<void> {
    const nBill = new Bill();
    nBill.user = user;
    nBill.action = BillAction.BUY_TICKET_BLOCK;
    nBill.amount = paidPrice;
    nBill.points = paidPrice;
    nBill.ticket_price = paidPrice;
    nBill.type = BillType.BALANCE;
    nBill.transactionType = TransactionType.REVENUE;
    await transactionManager.getRepository(Bill).save(nBill);
  }

  async setEndTime(ticketUser: TicketUser, transactionManager: EntityManager) {
    // Ticket-flow redesign 2026-10-02 — CẢ 3 loại vé đều là pass:
    // KHÔNG set endTime khi kết thúc chuyến đi. endTime của pass là CỬA
    // SỔ HIỆU LỰC (DAY: cuối hôm nay; BLOCK: unlock đầu + 4h; MONTH: mua
    // + 30 ngày), ghi đè sẽ phá pass. Thời gian từng chuyến nằm ở
    // rent.startTime/returnTime; overtime vẫn tính riêng trong endRent
    // (calculateJourney). Chặn ở đây để mọi đường kết thúc chuyến
    // (endRent / manualEndRent / systemEndOvertime) đều an toàn.
    if (
      ticketUser?.ticket?.type === TicketType.DAY ||
      ticketUser?.ticket?.type === TicketType.BLOCK ||
      ticketUser?.ticket?.type === TicketType.MONTH
    ) {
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
}
