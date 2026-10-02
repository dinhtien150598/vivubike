import { getRepository } from '@common/utils/legacy-repository';
import User from '@modules/user/entities/user.entity';
import { UserService } from '@modules/user/user.service';
import { WalletService } from '@modules/user/wallet.service';
import { BadRequestException, Injectable, HttpStatus } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { List } from '@common/utils/list-response';
import { pageParams, toList } from '@common/utils/pagination';
import { I18nService } from 'nestjs-i18n';
import { EntityManager, Repository, SelectQueryBuilder } from 'typeorm';
import { OrderBy } from '@common/utils/order-by';
import { BillAction, BillType, TransactionType } from './bill.constant';
import { ListBillDto } from './dto/list-bill.dto';
import { MyBillDto, SortByUserBill } from './dto/my-bill.dto';
import Bill from './entities/bill.entity';
import { trim } from 'lodash';
import { ListBillByUserDto, SortBillByUser } from './dto/list-bill-by-user.dto';
import * as dayjs from 'dayjs';
import { ManualRechargePointDto } from './dto/manual-recharge-point.dto';
import Admin from '@modules/admin/entities/admin.entity';
import File from '../file/entities/file.entity';
import PaymentMethod from '../payment/entities/paymentMethod.entity';
import Payment from '../payment/entities/payment.entity';
import { v4 as uuid } from 'uuid';
import { PaymentStatus } from '../payment/payment.constant';
import { EvictUserPointDto } from './dto/evict-user-point.dto';
import { Timeout } from '@nestjs/schedule';

@Injectable()
export class BillService {
  constructor(
    @InjectRepository(Bill)
    private billRepository: Repository<Bill>,
    private readonly i18n: I18nService,
    private userService: UserService,
    private readonly walletService: WalletService,
  ) {}

  async findOne(id: number, lang: string): Promise<Bill> {
    const bill: Bill = await this.billRepository
      .createQueryBuilder('bill')
      .leftJoinAndSelect('bill.user', 'user')
      .leftJoinAndSelect('bill.userShare', 'userShare')
      .leftJoinAndSelect('bill.userReceiver', 'userReceiver')
      .leftJoinAndSelect('bill.payment', 'payment')
      .leftJoinAndSelect('payment.paymentMethod', 'paymentMethod')
      .andWhere('bill.id = :bId', { bId: id })
      .getOne();

    if (!bill) {
      const message: string = await this.i18n.t('bill.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    return bill;
  }

  async find(payload: ListBillDto): Promise<List<Bill>> {
    const {
      sortBy,
      orderBy,
      action,
      paymentStatus,
      paymentType,
      name,
      phone,
      fromDate,
      toDate,
      referenceNumber,
    } = payload;
    const { page, limit, skip } = pageParams(payload);

    let queryBuilder: SelectQueryBuilder<Bill> = getRepository(Bill)
      .createQueryBuilder('bill')
      .leftJoinAndSelect('bill.payment', 'payment')
      .leftJoinAndSelect('payment.paymentMethod', 'paymentMethod')
      .leftJoinAndSelect('bill.user', 'user')
      .leftJoinAndSelect('bill.userShare', 'userShare')
      .leftJoinAndSelect('bill.userReceiver', 'userReceiver')
      .andWhere(`user.deletedAt IS NULL`);

    if (action) {
      queryBuilder = queryBuilder.andWhere('bill.action = :action', { action });
    }

    if (fromDate && toDate) {
      queryBuilder = queryBuilder.andWhere(
        'bill.createdAt >= :fromDate AND bill.createdAt < :toDate',
        { fromDate: `${fromDate} 00:00:00`, toDate: `${toDate} 23:59:59` },
      );
    }

    if (referenceNumber) {
      queryBuilder = queryBuilder.andWhere(
        'payment.referenceNumber = :refNumber',
        { refNumber: trim(referenceNumber) },
      );
    }

    if (paymentStatus) {
      queryBuilder = queryBuilder.andWhere('payment.status = :pStatus', {
        pStatus: paymentStatus,
      });
    }

    if (paymentType) {
      queryBuilder = queryBuilder.andWhere(
        'paymentMethod.paymentType = :pmType',
        {
          pmType: paymentType,
        },
      );
    }

    if (name) {
      queryBuilder = queryBuilder.andWhere('user.fullName LIKE :name', {
        name: `%${name}%`,
      });
    }

    if (phone) {
      queryBuilder = queryBuilder.andWhere('user.phone LIKE :phone', {
        phone: `%${phone}%`,
      });
    }

    const [data, total]: [Bill[], number] = await queryBuilder
      .take(limit)
      .skip(skip)
      .orderBy(`bill.${sortBy}`, orderBy)
      .getManyAndCount();

    return toList([data, total], page, limit);
  }

  async findByUser(
    id: number,
    payload: ListBillByUserDto,
  ): Promise<List<Bill>> {
    const {
      sortBy = SortBillByUser.ID,
      orderBy = OrderBy.DESC,
      fromDate,
      toDate,
      action,
      paymentStatus,
      paymentType,
      referenceNumber,
    } = payload;

    const { page, limit, skip } = pageParams(payload);

    let queryBuilder: SelectQueryBuilder<Bill> = this.billRepository
      .createQueryBuilder('bill')
      .leftJoinAndSelect('bill.user', 'user')
      .leftJoinAndSelect('bill.userShare', 'userShare')
      .leftJoinAndSelect('bill.userReceiver', 'userReceiver')
      .leftJoinAndSelect('bill.payment', 'payment')
      .leftJoinAndSelect('payment.paymentMethod', 'paymentMethod')
      .leftJoinAndSelect('bill.rent', 'rent')
      .where('user.id = :uId', { uId: id });

    if (action) {
      queryBuilder = queryBuilder.andWhere('bill.action = :bAction', {
        bAction: action,
      });
    }

    if (fromDate && toDate) {
      const from = dayjs(fromDate).startOf('day').format('YYYY-MM-DD HH:mm:ss');
      const to = dayjs(toDate).startOf('day').format('YYYY-MM-DD HH:mm:ss');

      queryBuilder = queryBuilder.andWhere(
        'bill.createdAt >= :bFrom AND bill.createdAt <= :bTo',
        { bFrom: from, bTo: to },
      );
    }

    if (paymentStatus) {
      queryBuilder = queryBuilder.andWhere('payment.status = :pStatus', {
        pStatus: paymentStatus,
      });
    }
    if (paymentType) {
      queryBuilder = queryBuilder.andWhere(
        'paymentMethod.paymentType = :pmType',
        { pmType: paymentType },
      );
    }
    if (referenceNumber) {
      const trimRefNumber = trim(referenceNumber);
      queryBuilder = queryBuilder.andWhere(
        'payment.referenceNumber = :pRefNumber',
        { pRefNumber: trimRefNumber },
      );
    }

    const [data, total]: [Bill[], number] = await queryBuilder
      .take(limit)
      .skip(skip)
      .orderBy(`bill.${sortBy}`, orderBy)
      .getManyAndCount();

    return toList([data, total], page, limit);
  }

  async findByCondition(condition: any): Promise<Bill> {
    return await this.billRepository.findOne(condition);
  }

  // ======api==============
  // [GET - /bill]
  async getMyBill(
    query: MyBillDto,
    userId: number,
    lang: string,
  ): Promise<List<Bill>> {
    const {
      orderBy = OrderBy.DESC,
      sortBy = SortByUserBill.CREATED_AT,
      sharePoint,
    } = query;

    const { page, limit, skip } = pageParams(query);

    const user: User = await this.userService.findByCondition({ id: userId });
    if (!user) {
      const message: string = await this.i18n.t('user.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    const queryBuilder: SelectQueryBuilder<Bill> = this.billRepository
      .createQueryBuilder('bill')
      .leftJoinAndSelect('bill.user', 'user')
      .leftJoinAndSelect('bill.payment', 'payment')
      .leftJoinAndSelect('payment.paymentMethod', 'paymentMethod')
      .leftJoinAndSelect('bill.userShare', 'userShare')
      .leftJoinAndSelect('bill.userReceiver', 'userReceiver')
      .leftJoinAndSelect('bill.rent', 'rent')
      .leftJoinAndSelect('rent.ticket', 'rentTicket')
      .leftJoinAndSelect('rentTicket.ticket', 'ticket')
      .andWhere('user.id = :uId', { uId: userId });

    if (typeof sharePoint !== 'undefined') {
      queryBuilder.andWhere('bill.action IN (:...bAction)', {
        bAction: sharePoint
          ? [BillAction.SHARE_POINT, BillAction.RECEIVE_POINT]
          : [
              BillAction.RECHARGE_POINT,
              BillAction.BUY_TICKET_DAY,
              BillAction.BUY_TICKET_MONTH, // Task 2.6
              BillAction.PAY_RENT,
              BillAction.SHARE_POINT,
              BillAction.RECEIVE_POINT,
              // BillAction.EVICT_POINT,
            ],
      });
    }

    const [data, total]: [Bill[], number] = await queryBuilder
      .select([
        'bill',
        'user',
        'payment',
        'paymentMethod',
        'userShare',
        'userReceiver',
        'rent.id',
        'rentTicket.id',
        'ticket.id',
        'ticket.type',
      ])
      .take(limit)
      .skip(skip)
      .orderBy(`bill.${sortBy}`, orderBy)
      .getManyAndCount();

    return toList([data, total], page, limit);
  }

  // truy thu điểm
  // [POST - /bill/evict-user-point]
  async evictUserPoint(admin: Admin, payload: EvictUserPointDto, lang: string) {
    const { userId, description, amount } = payload;
    const gUser = await getRepository(User)
      .createQueryBuilder('user')
      .where('user.id = :uId', { uId: userId })
      .andWhere('user.deletedAt IS NULL')
      .getOne();

    if (!gUser) {
      const message: string = await this.i18n.t('user.notFound', {
        lang,
      });
      throw new BadRequestException(message);
    }

    return this.billRepository.manager
      .transaction(async (transactionManager: EntityManager) => {
        const nBill = new Bill();
        nBill.amount = amount;
        nBill.points = amount;
        nBill.action = BillAction.EVICT_POINT;
        nBill.type = BillType.BALANCE;
        nBill.userId = userId;
        nBill.createdById = admin.id;
        nBill.description = description || null;
        await transactionManager.getRepository(Bill).save(nBill);

        const before = await this.walletService.lockWallet(
          transactionManager,
          userId,
        );
        if (before.points < amount) {
          const message: string = await this.i18n.t('bill.userPointNotEnough', {
            lang,
          });
          throw new BadRequestException(message);
        }

        await this.walletService.adjust(transactionManager, userId, {
          points: -amount,
        });

        return true;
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
}
