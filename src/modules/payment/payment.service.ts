import { getRepository } from '@common/utils/legacy-repository';
import Admin from '@modules/admin/entities/admin.entity';
import Bill from '@modules/bill/entities/bill.entity';
import File from '@modules/file/entities/file.entity';
import { FileService } from '@modules/file/file.service';
import User from '@modules/user/entities/user.entity';
import { WalletService } from '@modules/user/wallet.service';
import { HttpService } from '@nestjs/axios';
import {
  ForbiddenException,
  BadRequestException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { List } from '@common/utils/list-response';
import { OrderBy } from '@common/utils/order-by';
import { pageParams, toList } from '@common/utils/pagination';
import * as dayjs from 'dayjs';
import * as isBetween from 'dayjs/plugin/isBetween';
import { Response } from 'express';
import { toUpper, trim } from 'lodash';
import { I18nService } from 'nestjs-i18n';
import {
  Brackets,
  DeleteResult,
  EntityManager,
  FindOperator,
  In,
  Like,
  Repository,
  UpdateResult,
} from 'typeorm';
import { BillAction, BillType, TransactionType } from './../bill/bill.constant';
import { LogsService } from './../logs/logs.service';
import { UserService } from './../user/user.service';
import { CreateMoMoPaymentDto } from './dto/create-momo-payment.dto';
import { CreatePaymentMethodDto } from './dto/create-payment-method.dto';
import { CreateVTCPayPaymentDto } from './dto/create-vtcpay-payment.dto';
import {
  ListPaymentMethodDto,
  SortByMethod,
} from './dto/list-payment-method.dto';
import { RespPostMomoPayment } from './dto/resp-post-momo-payment.dto';
import { UpdatePaymentMethodDto } from './dto/update-payment-method.dto';
import { AdminRefundPaymentDto } from './dto/admin-refund-payment.dto';
import Payment from './entities/payment.entity';
import PaymentMethod from './entities/paymentMethod.entity';
import {
  MoMoPayment,
  MomoPaymentResult,
  PayloadPayment,
  RespPaymentUrl,
} from './momo';
import {
  CountryCode,
  Currency,
  Display,
  ICheckoutStatus,
  IResponseOrder,
  ISignature,
  Language,
  MerchantType,
  OrderMessage,
  OrderRespStatus,
  OrderStatus,
  PaymentStatus,
  PaymentType,
  Status,
} from './payment.constant';
import { VTCPayPayment } from './vtcpay';
import { ListDepositPointDto } from './dto/list-deposit-point.dto';
import { TogglePaymentStatusDto } from './dto/toggle-payment-status.dto';
import { NotificationService } from '../notification/notification.service';
import { paymentConfig } from './payment.config';
dayjs.extend(isBetween);

/**
 * A push notification queued while a payment settled — flushed AFTER the
 * surrounding transaction commits so users are never notified about a
 * rolled-back settlement.
 */
interface PaymentNotification {
  devices: { fcmToken: string }[];
  title: string;
  body: string;
}

@Injectable()
export class PaymentService {
  private readonly logger = new Logger(PaymentService.name);
  private readonly VTCPay = new VTCPayPayment();
  private readonly MoMo = new MoMoPayment();

  constructor(
    @InjectRepository(PaymentMethod)
    private paymentMethodRepository: Repository<PaymentMethod>,
    @InjectRepository(Payment)
    private paymentRepository: Repository<Payment>,
    private readonly i18n: I18nService,
    private readonly fileService: FileService,
    private readonly httpService: HttpService,
    private readonly userService: UserService,
    private readonly logsService: LogsService,
    private readonly notificationService: NotificationService,
    private readonly walletService: WalletService,
  ) {}

  /**
   * Atomic idempotency claim: transitions the payment row only if it is
   * still PENDING. Returns true exactly once per payment — the losing
   * side of a concurrent webhook gets `false` and must not touch the
   * wallet.
   */
  private async transitionPendingPayment(
    txm: EntityManager,
    payment: Payment,
    toStatus: PaymentStatus,
    fields: {
      transactionID: string | null;
      message: string | null;
      order_payload: any;
    },
  ): Promise<boolean> {
    const result = await txm.getRepository(Payment).update(
      {
        id: payment.id,
        status: PaymentStatus.PENDING,
      },
      {
        status: toStatus,
        transactionID: fields.transactionID,
        message: fields.message,
        order_payload: fields.order_payload,
      },
    );

    return result.affected === 1;
  }

  /** Persists just the raw gateway payload on a replayed callback. */
  private async savePayloadOnly(
    txm: EntityManager,
    payment: Payment,
    order_payload: any,
  ): Promise<void> {
    await txm
      .getRepository(Payment)
      .update({ id: payment.id }, { order_payload: order_payload ?? null });
  }

  /**
   * Sends every queued notification, in parallel, after the caller's
   * transaction has committed. No artificial delays. Descriptors
   * without devices are skipped.
   */
  private async flushNotifications(
    descriptors: PaymentNotification[],
  ): Promise<void> {
    await Promise.all(
      (descriptors || [])
        .filter((d) => d.devices?.length)
        .map((d) =>
          this.notificationService.sendNotiToMultipleDevice({
            payloadData: {},
            title: d.title,
            token: d.devices.map((i) => i.fcmToken),
            body: d.body,
          }),
        ),
    );
  }

  /**
   * The single settlement path for a successful top-up. Must run inside
   * a transaction. Idempotent: once the payment row has left PENDING a
   * replay only re-persists the payload — the wallet is touched exactly
   * once per payment.
   *
   * Returns the notification descriptors to flush after commit.
   */
  private async settleSuccessfulTopUp(
    txm: EntityManager,
    params: {
      payment: Payment;
      gatewayAmount?: number;
      transId: string | null;
      message: string | null;
      rawPayload: any;
    },
  ): Promise<PaymentNotification[]> {
    const { payment, gatewayAmount, transId, message, rawPayload } = params;
    const bill = payment.bill;
    const amount = Number(bill.amount);

    if (
      gatewayAmount !== undefined &&
      Number(gatewayAmount) !== Number(amount)
    ) {
      await txm.getRepository(Payment).update(
        { id: payment.id },
        {
          transactionID: transId,
          message,
          order_payload: rawPayload,
        },
      );

      throw new BadRequestException('Order amount diff with bill amount.');
    }

    const claimed = await this.transitionPendingPayment(
      txm,
      payment,
      PaymentStatus.SUCCESSFULLY,
      {
        transactionID: transId,
        message,
        order_payload: rawPayload,
      },
    );
    if (!claimed) {
      // REPLAY — another webhook already settled this payment.
      await this.savePayloadOnly(txm, payment, rawPayload);

      return [];
    }

    const user = bill.user;
    const before = await this.walletService.lockWallet(txm, user.id);

    // devices read can stay non-locking — tokens only
    const gUser = await txm.getRepository(User).findOne({
      where: { id: user.id },
      relations: ['devices'],
    });
    const devices = gUser?.devices ?? [];

    const s = this.walletService.computeTopUpSettlement(before, amount);
    await this.walletService.adjust(txm, user.id, {
      points: s.pointsDelta,
      debtPoints: s.debtDelta,
    });

    if (s.debtCleared > 0) {
      const debtBill = new Bill();
      debtBill.amount = bill.amount;
      debtBill.action = BillAction.DEBT_POINT_PAY;
      debtBill.type = BillType.BALANCE;
      debtBill.userId = user.id;
      debtBill.points = bill.amount;
      debtBill.debtPoint = s.remainingDebt;
      debtBill.transactionType = TransactionType.REVENUE;
      await txm.getRepository(Bill).save(debtBill);
    }

    const title = `Thông báo thanh toán`;
    let body: string;
    switch (s.kind) {
      case 'debt-partial':
      case 'debt-full':
        body = `Bạn đã thanh toán thành công số điểm nợ: ${before.debtPoints}, điểm hiện tại của bạn là: ${s.after.points}.`;
        break;
      case 'negative-partial':
        body = `Bạn đã thanh toán thành công số điểm nợ: ${Math.min(
          Math.abs(before.points),
          amount,
        )}, điểm hiện tại của bạn là: ${s.after.points}.`;
        break;
      default:
        // top-up
        body = `Bạn đã nạp đủ thành công số điểm: ${amount}.`;
        break;
    }

    return [{ devices, title, body }];
  }

  /**
   * Marks a PENDING payment FAIL/CANCELLED. Must run inside a
   * transaction. Idempotent like settleSuccessfulTopUp.
   *
   * `settleDebtOnFail` is ONLY used by the VTCPay webhook path and
   * preserves the original quirk of zeroing a positive
   * points+debtPoints wallet on a failed payment.
   */
  private async markTopUpFailed(
    txm: EntityManager,
    params: {
      payment: Payment;
      toStatus: PaymentStatus.FAIL | PaymentStatus.CANCELLED;
      transId: string | null;
      message: string | null;
      rawPayload: any;
      settleDebtOnFail?: boolean;
    },
  ): Promise<void> {
    const {
      payment,
      toStatus,
      transId,
      message,
      rawPayload,
      settleDebtOnFail,
    } = params;

    const claimed = await this.transitionPendingPayment(
      txm,
      payment,
      toStatus,
      {
        transactionID: transId,
        message,
        order_payload: rawPayload,
      },
    );
    if (!claimed) {
      // REPLAY — status already moved by someone else.
      await this.savePayloadOnly(txm, payment, rawPayload);

      return;
    }

    if (!settleDebtOnFail) return;

    const user = payment.bill.user;
    const before = await this.walletService.lockWallet(txm, user.id);
    if (before.points > 0 && before.debtPoints > 0) {
      await this.walletService.adjust(txm, user.id, {
        points: -before.debtPoints,
        debtPoints: -before.debtPoints,
      });

      // create bill debt point
      const debtBill = new Bill();
      debtBill.amount = payment.bill.amount;
      debtBill.points = payment.bill.amount;
      debtBill.action = BillAction.DEBT_POINT_PAY;
      debtBill.type = BillType.BALANCE;
      debtBill.userId = user.id;
      debtBill.debtPoint =
        before.points < before.debtPoints
          ? before.debtPoints - before.points
          : 0;
      debtBill.transactionType = TransactionType.REVENUE;
      await txm.getRepository(Bill).save(debtBill);
    }
  }

  async getOrderStatus(orderId: string, requesterId: number) {
    try {
      const payloadMomoOrder = this.MoMo.generateCheckOrderParam({
        lang: 'vi',
        orderId,
        requestId: `${Date.now()}`,
      });
      const { checkOrderParam, checkOrderUrl } =
        this.MoMo.generateCheckOrderUrl(payloadMomoOrder);
      const order = await this.httpService.axiosRef.post(
        checkOrderUrl,
        JSON.stringify(checkOrderParam),
        {
          headers: {
            'Content-Type': 'application/json',
          },
        },
      );

      const dataOrder = order.data;

      const payment = await this.paymentRepository.findOne({
        where: { referenceNumber: orderId },
        relations: ['paymentMethod', 'bill'],
      });
      const paymentMethod = payment.paymentMethod;
      if (!payment || !paymentMethod)
        throw new BadRequestException('Payment transaction not found.');

      // Customers may only poll their own orders.
      if (payment.bill?.user?.id !== requesterId) {
        throw new ForbiddenException();
      }

      return {
        createdAt: payment.createdAt,
        status: payment.status,
        referenceNumber: payment.referenceNumber,
        paymentMethod: {
          method: paymentMethod.method,
          paymentType: paymentMethod.paymentType,
        },
        dataOrder,
      };
    } catch (error) {
      throw new BadRequestException();
    }
  }

  /**
   * ======= PAYMENT/CHECKOUT =======
   */
  // ===VTCPay====
  async generateVTCPayUrl(
    payload: CreateVTCPayPaymentDto,
    user: User,
    lang: string,
  ): Promise<string> {
    const { amount, country, currency, language, paymentMethodId } = payload;
    const getUser: User = await this.userService.findById(user.id);
    if (!getUser) {
      const message: string = await this.i18n.t('user.notFound', { lang });
      throw new BadRequestException(message);
    }
    const pm: PaymentMethod = await this.findOnePaymentMethod(
      paymentMethodId,
      lang,
    );
    // Generate refNumber, create payment
    const randStr = new Date().getTime().toString(16);
    const referenceNumber = `VVB-${randStr}`;
    const existRefNumber = await getRepository(Payment).findOne({
      where: { referenceNumber },
    });
    if (existRefNumber) {
      const message: string = await this.i18n.t(
        'payment.transactionDuplicate',
        { lang },
      );
      throw new BadRequestException(message);
    }

    return await this.paymentRepository.manager
      .transaction(async (transactionManager: EntityManager) => {
        // save bill
        const nBill: Bill = new Bill();
        nBill.amount = amount;
        nBill.action = BillAction.RECHARGE_POINT;
        nBill.type = BillType.BALANCE;
        nBill.user = getUser;
        nBill.points = amount;
        nBill.transactionType = TransactionType.REVENUE;
        const bill = await transactionManager.getRepository(Bill).save(nBill);

        // init payment
        const payment: Payment = new Payment();
        payment.referenceNumber = referenceNumber;
        payment.status = PaymentStatus.PENDING;
        payment.paymentMethod = pm;
        payment.bill = bill;

        // Generate signature param, must fill by alphabet field
        const payload: ISignature = {
          amount: +amount,
          country: country ?? CountryCode.VN,
          currency: currency ?? Currency.VND,
          language: language ?? Language.VI,
          payment_type: pm.method,
          reference_number: referenceNumber,
          website_id: paymentConfig.vtcpayWebId,
        };

        const url = this.VTCPay.generatePaymentUrl(payload);
        payment.log_request = url;
        await transactionManager.getRepository(Payment).save(payment);

        return url;
      })
      .catch(async (err) => {
        this.logger.error('Cannot generate payment url', {
          user: {
            id: user.id,
            name: user.fullName,
          },
          payload,
        });
        if (err?.status === HttpStatus.BAD_REQUEST) {
          throw err;
        } else {
          const message: string = await this.i18n.t('payment.error', {
            lang,
          });

          throw new BadRequestException(message);
        }
      });
  }

  async postVTCPayCallback(payload: {
    data: string;
    signature: string;
  }): Promise<void> {
    const v = this.VTCPay.verifyCallbackData(payload);
    if (!v.ok) {
      this.logger.warn(`VTCPay callback rejected: ${v.reason}`);
      throw new BadRequestException('Invalid payment callback signature.');
    }
    const checkoutData = v.checkoutData;

    const payment: Payment = await this.paymentRepository
      .createQueryBuilder('payment')
      .leftJoinAndSelect('payment.bill', 'bill')
      .leftJoinAndSelect('bill.user', 'user')
      .where('payment.referenceNumber = :pRefNumber', {
        pRefNumber: checkoutData.reference_number,
      })
      .getOne();
    if (!payment || !payment?.bill) {
      this.logger.error('[POST] Not found bill/payment');
      return;
    }

    const fields = {
      transactionID: checkoutData?.trans_ref_no || null,
      message: checkoutData?.message || null,
      order_payload: checkoutData || null,
    };

    /**
     * Status: 1 - successfully
     */
    const dataStatus = Number(checkoutData.status);
    if (dataStatus === OrderStatus.SUCCESSFULLY) {
      const descriptors = await this.paymentRepository.manager.transaction(
        async (transactionManager: EntityManager) =>
          this.settleSuccessfulTopUp(transactionManager, {
            payment,
            gatewayAmount: undefined,
            transId: fields.transactionID,
            message: fields.message,
            rawPayload: fields.order_payload,
          }),
      );

      await this.flushNotifications(descriptors);

      return;
    }

    /**
     * Status: failed
     */
    if (
      dataStatus === OrderStatus.FAIL ||
      dataStatus === OrderStatus.PAYMENT_FAIL
    ) {
      await this.paymentRepository.manager.transaction(
        (transactionManager: EntityManager) =>
          this.markTopUpFailed(transactionManager, {
            payment,
            toStatus: PaymentStatus.FAIL,
            settleDebtOnFail: true,
            transId: fields.transactionID,
            message: fields.message,
            rawPayload: fields.order_payload,
          }),
      );

      return;
    }

    // save info payment when not fail or success for debug
    await this.paymentRepository.manager.transaction(
      async (transactionManager: EntityManager) => {
        const claimed = await this.transitionPendingPayment(
          transactionManager,
          payment,
          PaymentStatus.PENDING,
          fields,
        );
        if (!claimed) {
          await this.savePayloadOnly(
            transactionManager,
            payment,
            fields.order_payload,
          );
        }
      },
    );
  }

  async getVTCPayCallback(payload: ICheckoutStatus): Promise<any> {
    const { reference_number, status, trans_ref_no } = payload;

    const payment: Payment = await this.paymentRepository
      .createQueryBuilder('payment')
      .leftJoinAndSelect('payment.bill', 'bill')
      .leftJoinAndSelect('bill.user', 'user')
      .where('payment.referenceNumber = :ref', { ref: reference_number })
      .getOne();

    if (!payment || !payment.bill) {
      return {
        status: OrderStatus.NOT_FOUND,
        orderId: trans_ref_no,
        message: OrderMessage.NOT_FOUND,
      };
    }

    const dataStatus = Number(status);
    if (dataStatus === OrderStatus.SUCCESSFULLY) {
      return {
        status: OrderStatus.SUCCESSFULLY,
        orderId: trans_ref_no,
        message: OrderMessage.SUCCESSFULLY,
      };
    }

    if (dataStatus === OrderStatus.FAIL) {
      return {
        status: OrderStatus.FAIL,
        orderId: trans_ref_no,
        message: OrderMessage.FAIL,
      };
    }

    if (dataStatus === OrderStatus.PENDING) {
      return {
        status: OrderStatus.PENDING,
        orderId: trans_ref_no,
        message: OrderMessage.PENDING,
      };
    }

    return {
      status: dataStatus,
      orderId: trans_ref_no,
      message: OrderMessage.NOT_SUCCESS,
    };
  }

  // ===MoMo======
  async generateMomoUrl(
    user: User,
    payload: CreateMoMoPaymentDto,
    lang: string,
  ) {
    const gUser = await getRepository(User).findOne({
      where: { id: user.id },
    });
    if (!gUser) throw new BadRequestException('Người dùng không tồn tại.');

    const { amount, language, paymentMethodId } = payload;
    const requestId = `${Date.now()}`;
    // Generate refNumber, create payment
    const randStr = new Date().getTime().toString(16);
    const referenceNumber = `VVB-${randStr}`;
    const existRefNumber = await getRepository(Payment).findOne({
      where: { referenceNumber },
    });
    if (existRefNumber) {
      const message: string = await this.i18n.t(
        'payment.transactionDuplicate',
        { lang },
      );
      throw new BadRequestException(message);
    }
    const pm = await getRepository(PaymentMethod).findOne({
      where: { id: paymentMethodId, paymentType: PaymentType.MOMO },
    });
    if (!pm) {
      const message: string = await this.i18n.t('paymentMethod.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    const payloadPayment: PayloadPayment = {
      partnerName: 'ViVuBike',
      storeId: paymentConfig.storeId,
      requestId: requestId,
      amount: amount,
      orderId: referenceNumber,
      orderInfo: 'Nạp điểm app ViVuBike',
      requestType: 'captureWallet',
      extraData: '',
      autoCapture: true,
      lang: language,
    };
    const paymentPayload = this.MoMo.generatePaymentParam(payloadPayment);
    const { createOrderUrl, paymentParam } =
      this.MoMo.generatePaymentUrl(paymentPayload);

    let order: any;
    try {
      order = await this.httpService.axiosRef.post(
        createOrderUrl,
        JSON.stringify(paymentParam),
        {
          headers: {
            'Content-Type': 'application/json',
          },
        },
      );
    } catch (error) {
      console.log('[createOrderUrl]🛑️ ~ Errors ', error?.message || error);
    }
    if (!order) {
      const message: string = await this.i18n.t('app.error', { lang });
      throw new BadRequestException(message);
    }
    const data: RespPaymentUrl = await order.data;
    const { message, responseTime, resultCode, payUrl, deeplink, qrCodeUrl } =
      data;

    return await this.paymentRepository.manager
      .transaction(async (transactionManager: EntityManager) => {
        // save bill
        const nBill = new Bill();
        nBill.amount = amount;
        nBill.action = BillAction.RECHARGE_POINT;
        nBill.type = BillType.BALANCE;
        nBill.user = gUser;
        nBill.points = amount;
        nBill.transactionType = TransactionType.REVENUE;
        const bill = await transactionManager.getRepository(Bill).save(nBill);

        // save payment
        const nPayment = new Payment();
        nPayment.referenceNumber = referenceNumber;
        nPayment.status = PaymentStatus.PENDING;
        nPayment.paymentMethod = pm;
        nPayment.bill = bill;
        nPayment.log_request = deeplink;
        const payment = await transactionManager
          .getRepository(Payment)
          .save(nPayment);

        return {
          message,
          responseTime,
          resultCode,
          referenceNumber: referenceNumber,
          paymentId: payment.id,
          payUrl,
          deeplink,
          qrCodeUrl,
        };
      })
      .catch(async (err) => {
        console.log('🛑️ ~ Errors generateMomoUrl', err);
        const resp = err.response;
        const message = resp?.data?.message;
        if (message) throw new BadRequestException(message);

        if (err?.status === HttpStatus.BAD_REQUEST) {
          throw err;
        } else {
          const message: string = await this.i18n.t('payment.error', {
            lang,
          });

          throw new BadRequestException(message);
        }
      });
  }

  async getMomoCallback(payload: any, res: Response) {
    const {
      amount,
      extraData,
      message,
      orderId,
      orderInfo,
      orderType,
      partnerCode,
      payType,
      requestId,
      responseTime,
      resultCode,
      signature,
      transId,
    } = payload;

    if (!this.MoMo.verifyIpnSignature(payload)) {
      this.logger.warn('MoMo redirect rejected: invalid signature');
      // keep the FE redirect contract, but surface the failure
      const pickData = {
        amount,
        extraData,
        message: 'Invalid signature',
        orderId,
        orderInfo,
        orderType,
        partnerCode,
        payType,
        requestId,
        responseTime,
        resultCode: -84,
        transId,
      };

      const redirectUrl = this.MoMo.getUrlRedirectToApp(pickData);

      return res.redirect(301, redirectUrl);
    }

    const payment = await getRepository(Payment)
      .createQueryBuilder('payment')
      .leftJoinAndSelect('payment.bill', 'bill')
      .where('payment.referenceNumber = :pRefNumber', { pRefNumber: orderId })
      .andWhere('paymentMethod.paymentType = :pmType', {
        pmType: PaymentType.MOMO,
      })
      .getOne();
    if (!payment)
      throw new BadRequestException('Payment transaction not found.');

    const bill = payment.bill;

    const nAmount = Number(amount);
    const billAmount = bill.amount || 0;
    if (billAmount !== nAmount) {
      payment.transactionID = transId ? `${transId}` : '0';
      payment.message = message || null;
      payment.order_payload = payload ? JSON.stringify(payload) : null;
      await getRepository(Payment).save(payment);

      throw new BadRequestException('Order amount diff with bill amount.');
    }

    const pickData = {
      amount,
      extraData,
      message,
      orderId,
      orderInfo,
      orderType,
      partnerCode,
      payType,
      requestId,
      responseTime,
      resultCode,
      transId,
    };

    const redirectUrl = this.MoMo.getUrlRedirectToApp(pickData);
    return res.redirect(301, redirectUrl);
  }

  async postMomoCallback(payload: RespPostMomoPayment) {
    if (!this.MoMo.verifyIpnSignature(payload)) {
      this.logger.warn('MoMo IPN rejected: invalid signature');
      throw new BadRequestException('Invalid MoMo IPN signature.');
    }

    const { amount, message, orderId, resultCode, transId } = payload;

    const payment = await this.paymentRepository
      .createQueryBuilder('payment')
      .leftJoinAndSelect('payment.bill', 'bill')
      .leftJoinAndSelect('bill.user', 'user')
      .leftJoinAndSelect('payment.paymentMethod', 'paymentMethod')
      .where('payment.referenceNumber = :pRefNumber', { pRefNumber: orderId })
      .getOne();
    if (!payment || !payment?.bill)
      throw new BadRequestException('Payment transaction not found.');

    const bill = payment?.bill;
    const user = bill?.user;
    if (!user) {
      await this.paymentRepository.update(
        { id: payment.id },
        {
          transactionID: transId ? `${transId}` : '0',
          message: message || null,
          order_payload: payload ? (payload as any) : null,
        },
      );

      return { success: false, message: 'User payment not found.' };
    }

    const fields = {
      transactionID: transId ? `${transId}` : '0',
      message: message || null,
      order_payload: payload ? JSON.stringify(payload) : null,
    };

    let descriptors: PaymentNotification[] = [];
    await this.paymentRepository.manager
      .transaction(async (transactionManager: EntityManager) => {
        if (resultCode === MomoPaymentResult.SUCCESS) {
          descriptors = await this.settleSuccessfulTopUp(transactionManager, {
            payment,
            gatewayAmount: Number(amount),
            transId: fields.transactionID,
            message: fields.message,
            rawPayload: fields.order_payload,
          });
        } else if (resultCode === MomoPaymentResult.CANCELLED) {
          await this.markTopUpFailed(transactionManager, {
            payment,
            toStatus: PaymentStatus.CANCELLED,
            transId: fields.transactionID,
            message: fields.message,
            rawPayload: fields.order_payload,
          });
        } else if (
          resultCode === MomoPaymentResult.AUTHENTICATE_FAIL ||
          resultCode === MomoPaymentResult.DENIED
        ) {
          await this.markTopUpFailed(transactionManager, {
            payment,
            toStatus: PaymentStatus.FAIL,
            transId: fields.transactionID,
            message: fields.message,
            rawPayload: fields.order_payload,
          });
        } else {
          // 1000 / 1005 / unknown — stay PENDING, persist payload only
          const claimed = await this.transitionPendingPayment(
            transactionManager,
            payment,
            PaymentStatus.PENDING,
            fields,
          );
          if (!claimed) {
            await this.savePayloadOnly(
              transactionManager,
              payment,
              fields.order_payload,
            );
          }
        }
      })
      .catch(async (err) => {
        this.logger.error(err);
        if (err?.status === HttpStatus.BAD_REQUEST) {
          throw err;
        } else {
          throw new BadRequestException(err);
        }
      });

    await this.flushNotifications(descriptors);

    return { success: true, message: 'ok' };
  }

  // ==== PaymentMethod ========
  async createPaymentMethod(
    createPaymentMethodDto: CreatePaymentMethodDto,
    lang: string,
  ): Promise<PaymentMethod> {
    const {
      imageId,
      status,
      method,
      display,
      description,
      paymentType,
      receiverAccount,
      intergratedID,
    } = createPaymentMethodDto;

    const nMethod: string = toUpper(method);
    /**
     * Find payment method by paymentType, method
     */
    const paymentMethod: PaymentMethod =
      await this.paymentMethodRepository.findOne({
        where: {
          method: nMethod,
          paymentType: paymentType,
        },
        withDeleted: true,
      });

    if (paymentMethod) {
      const message: string = await this.i18n.t('paymentMethod.existed', {
        lang,
      });

      throw new BadRequestException(message);
    }

    const nPaymentMethod: PaymentMethod = new PaymentMethod();
    const image: File = await this.fileService.findOne(imageId, lang);
    nPaymentMethod.image = image;
    nPaymentMethod.method = nMethod;
    nPaymentMethod.intergratedID = intergratedID;
    nPaymentMethod.receiverAccount = receiverAccount;
    nPaymentMethod.display = display;
    nPaymentMethod.status = status;
    nPaymentMethod.description = description;
    nPaymentMethod.paymentType = paymentType;

    return await this.paymentMethodRepository.save(nPaymentMethod);
  }

  async findPaymentMethod(
    query: ListPaymentMethodDto,
  ): Promise<List<PaymentMethod>> {
    const {
      sortBy = SortByMethod.ID,
      orderBy = OrderBy.ASC,
      method,
      status,
      display,
      paymentType,
      receiverAccount,
      intergratedID,
      merchantType,
    } = query;

    const { page, limit, skip } = pageParams(query);

    const filters: {
      method?: FindOperator<string>;
      receiverAccount?: FindOperator<string>;
      intergratedID?: number;
      merchantType?: MerchantType;
      paymentType?: PaymentType;
      display?: Display;
      status?: Status;
    } = {};
    if (method) {
      filters.method = Like(`%${toUpper(method)}%`);
    }
    if (receiverAccount) {
      filters.receiverAccount = Like(`%${receiverAccount}%`);
    }
    if (intergratedID) {
      filters.intergratedID = +intergratedID;
    }
    if (merchantType) {
      filters.merchantType = merchantType;
    }
    if (status) {
      filters.status = status;
    }
    if (paymentType) {
      filters.paymentType = paymentType;
    }
    if (display) {
      filters.display = display;
    }

    const [data, total]: [PaymentMethod[], number] =
      await this.paymentMethodRepository.findAndCount({
        where: filters,
        order: { [sortBy]: orderBy },
        relations: ['image'],
        take: limit,
        skip,
      });

    return toList([data, total], page, limit);
  }

  async findOnePaymentMethod(id: number, lang: string): Promise<PaymentMethod> {
    const paymentMethod: PaymentMethod =
      await this.paymentMethodRepository.findOne({
        where: { id },
        relations: ['image'],
      });

    if (!paymentMethod) {
      const message: string = await this.i18n.t('paymentMethod.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    return paymentMethod;
  }

  async updatePaymentMethod(
    id: number,
    {
      status,
      imageId,
      description,
      display,
      paymentType,
      method,
      receiverAccount,
      intergratedID,
    }: UpdatePaymentMethodDto,
    lang: string,
  ): Promise<UpdateResult> {
    const paymentMethod: PaymentMethod = await this.findOnePaymentMethod(
      id,
      lang,
    );
    const nMethod: string = trim(toUpper(method));

    if (
      paymentMethod.method !== nMethod ||
      paymentMethod.paymentType !== paymentType
    ) {
      const fPaymentMethod: PaymentMethod =
        await this.paymentMethodRepository.findOne({
          where: { paymentType, method: nMethod },
          withDeleted: true,
        });

      if (fPaymentMethod) {
        const message: string = await this.i18n.t('paymentMethod.existed', {
          lang,
        });

        throw new BadRequestException(message);
      }
    }

    const modified: {
      status: Status;
      image?: File;
      description?: string;
      display: Display;
      paymentType?: PaymentType;
      method?: string;
      receiverAccount?: string;
      intergratedID?: number;
    } = {
      method: nMethod,
      status,
      display,
    };

    if (description) {
      modified.description = description;
    }
    if (receiverAccount) {
      modified.receiverAccount = receiverAccount;
    }
    if (paymentType) {
      modified.paymentType = paymentType;
    }
    if (method) {
      modified.method = nMethod;
    }
    if (intergratedID) {
      modified.intergratedID = intergratedID;
    }

    if (imageId) {
      // await this.fileService.remove(modified.image.id, lang); // access denied
      const image: File = await this.fileService.findOne(imageId, lang);

      modified.image = image;
    }

    return await this.paymentMethodRepository.update(id, modified);
  }

  async remove(id: number, lang: string): Promise<DeleteResult> {
    await this.findOnePaymentMethod(id, lang);

    return await this.paymentMethodRepository.update(
      { id },
      { deletedAt: dayjs() },
    );
  }

  // ADMIN :::
  async listDepositPoint(query: ListDepositPointDto) {
    const { paymentStatus, fromDate, toDate, search } = query;

    const { page, limit, skip } = pageParams(query);
    const trimSearch = trim(search);

    let queryBuilder = getRepository(Payment)
      .createQueryBuilder('payment')
      .leftJoinAndSelect('payment.bill', 'bill')
      .leftJoinAndSelect('bill.user', 'user')
      .leftJoinAndSelect('payment.paymentMethod', 'paymentMethod');

    if (trimSearch) {
      queryBuilder = queryBuilder.andWhere(
        new Brackets((qb) => {
          qb.where(
            'LOWER(payment.referenceNumber) LIKE LOWER(:search) OR LOWER(user.phone) LIKE LOWER(:search) OR LOWER(user.fullName) LIKE LOWER(:search)',
            { search: `%${trimSearch}%` },
          );
        }),
      );
    }

    if (paymentStatus) {
      queryBuilder = queryBuilder.andWhere('payment.status = :pStatus', {
        pStatus: paymentStatus,
      });
    }

    if (fromDate && toDate) {
      queryBuilder = queryBuilder.andWhere(
        'payment.createdAt BETWEEN :fromDate AND :toDate',
        { fromDate: dayjs(fromDate).toDate(), toDate: dayjs(toDate).toDate() },
      );
    }

    const [data, total]: [Payment[], number] = await queryBuilder
      .orderBy('payment.id', 'DESC')
      .take(limit)
      .skip(skip)
      .getManyAndCount();

    return toList([data, total], page, limit);
  }

  async togglePaymentStatus(
    paymentId: number,
    { status }: TogglePaymentStatusDto,
  ) {
    try {
      const payment = await getRepository(Payment).findOne({
        where: { id: paymentId },
        relations: ['bill', 'bill.user'],
      });
      if (!payment) throw new BadRequestException('Không tìm thấy giao dịch.');
      if (payment.status === status) return true;
      if (payment.status !== PaymentStatus.PENDING) {
        throw new BadRequestException(
          'Chỉ giao dịch đang chờ xử lý mới được phép thay đổi trạng thái.',
        );
      }

      if (dayjs().diff(dayjs(payment.createdAt), 'minute') <= 30) {
        throw new BadRequestException(
          'Chỉ giao dịch sau 30 phút mới được phép thay đổi trạng thái.',
        );
      }

      let descriptors: PaymentNotification[] = [];

      switch (status) {
        case PaymentStatus.SUCCESSFULLY:
          descriptors = await this.paymentRepository.manager.transaction(
            (transactionManager: EntityManager) =>
              this.settleSuccessfulTopUp(transactionManager, {
                payment,
                gatewayAmount: undefined,
                transId: '0',
                message: null,
                rawPayload: null,
              }),
          );
          break;
        case PaymentStatus.CANCELLED:
        case PaymentStatus.FAIL:
          // plain status move — keep the stored transaction metadata as-is
          await this.paymentRepository.manager.transaction(
            (transactionManager: EntityManager) =>
              this.markTopUpFailed(transactionManager, {
                payment,
                toStatus: status,
                transId: payment.transactionID ?? null,
                message: payment.message ?? null,
                rawPayload: payment.order_payload ?? null,
              }),
          );
          break;
        default:
          break;
      }

      await this.flushNotifications(descriptors);

      return true;
    } catch (error) {
      throw error;
    }
  }

  /**
   * Admin-initiated FULL refund of a SUCCESSFUL top-up, pushed back
   * through the original gateway (MoMo / VTCPay family).
   *
   * Order of operations: the gateway money move happens FIRST — on a
   * gateway refusal nothing local changes and the admin can retry.
   * Only after the gateway confirms does one transaction claim the
   * status row atomically from SUCCESSFULLY (so concurrent calls
   * credit the wallet exactly once), create the REFUND bill (same
   * shape as rent refundRent: positive amount/points credited back)
   * and queue the FCM notification, flushed after commit.
   */
  async adminRefundPayment(
    paymentId: number,
    admin: Admin,
    payload: AdminRefundPaymentDto,
    lang: string,
  ) {
    const payment = await this.paymentRepository.findOne({
      where: { id: paymentId },
      relations: ['paymentMethod', 'bill', 'bill.user'],
    });

    if (!payment || !payment.bill) {
      const message: string = await this.i18n.t('payment.notFound', { lang });
      throw new NotFoundException(message);
    }

    const ALREADY_REFUNDED = 'Đã hoàn tiền trước đó.';
    if (payment.status === PaymentStatus.REFUNDED) {
      throw new BadRequestException(ALREADY_REFUNDED);
    }
    if (payment.status !== PaymentStatus.SUCCESSFULLY) {
      throw new BadRequestException(
        'Chỉ giao dịch thành công mới được hoàn tiền.',
      );
    }

    // second idempotency belt: an existing REFUND bill for this payment
    const existedRefundBill = await getRepository(Bill).findOne({
      where: { payment_id: payment.id, action: BillAction.REFUND },
    });
    if (existedRefundBill) {
      throw new BadRequestException(ALREADY_REFUNDED);
    }

    const bill = payment.bill;
    const user = bill.user;
    const amount = Number(bill.amount);
    const paymentType = payment.paymentMethod?.paymentType;
    const description =
      trim(payload?.reason) || `Hoàn tiền giao dịch ${payment.referenceNumber}`;

    let gatewayMessage: string | null = null;
    let gatewayPayload: any = null;
    let gatewayTransId: string | null = null;

    if (paymentType === PaymentType.MOMO) {
      const transId = payment.transactionID;
      if (!transId || transId === '0') {
        throw new BadRequestException('Giao dịch không có mã giao dịch cổng.');
      }

      const { refundUrl, refundParam } = this.MoMo.generateRefundUrl({
        requestId: `${Date.now()}`,
        orderId: payment.referenceNumber,
        amount,
        transId,
        lang: 'vi',
        description,
      });

      let data: any;
      try {
        const resp = await this.httpService.axiosRef.post(
          refundUrl,
          JSON.stringify(refundParam),
          {
            headers: {
              'Content-Type': 'application/json',
            },
          },
        );
        data = resp.data;
      } catch (error) {
        this.logger.error(
          `MoMo refund call failed for ${payment.referenceNumber}`,
          error?.response?.data || error?.message || error,
        );
        throw new BadRequestException(
          error?.response?.data?.message ||
            'Cổng MoMo hoàn tiền thất bại. Vui lòng thử lại sau.',
        );
      }

      if (!this.MoMo.verifyRefundResponseSignature(data)) {
        this.logger.error(
          `MoMo refund response signature invalid for ${payment.referenceNumber}`,
        );
        throw new BadRequestException('Invalid MoMo refund signature.');
      }

      gatewayPayload = data ? JSON.stringify(data) : null;
      gatewayMessage = data?.message || null;
      gatewayTransId = data?.transId ? `${data.transId}` : null;

      if (Number(data?.resultCode) !== MomoPaymentResult.SUCCESS) {
        this.logger.error(
          `MoMo refund rejected for ${payment.referenceNumber}: ${data?.resultCode} ${gatewayMessage}`,
        );
        throw new BadRequestException(
          gatewayMessage || 'Cổng MoMo từ chối hoàn tiền.',
        );
      }
    } else if (
      paymentType === PaymentType.VTC_PAY ||
      paymentType === PaymentType.DOMESTIC_BANK ||
      paymentType === PaymentType.INTERNATIONAL_CARD
    ) {
      const pm = payment.paymentMethod;
      const refundOrder = this.VTCPay.generateRefundMoneyOrder({
        pm,
        refNumber: payment.referenceNumber,
        refundAmount: amount,
      });

      let data: any;
      try {
        const resp = await this.httpService.axiosRef.post(
          this.VTCPay.getRefundMoneyUrl(),
          JSON.stringify(refundOrder),
          {
            headers: {
              'Content-Type': 'application/json',
            },
          },
        );
        data = resp.data;
      } catch (error) {
        this.logger.error(
          `VTCPay refund call failed for ${payment.referenceNumber}`,
          error?.response?.data || error?.message || error,
        );
        throw new BadRequestException(
          'Cổng VTCPay hoàn tiền thất bại. Vui lòng thử lại sau.',
        );
      }

      gatewayPayload = data ? JSON.stringify(data) : null;
      gatewayMessage = (data?.Description as string) || null;

      // ResponseCode 1 = success (same convention as the query API)
      if (Number(data?.ResponseCode) !== OrderRespStatus.SUCCESS) {
        this.logger.error(
          `VTCPay refund rejected for ${payment.referenceNumber}: ${data?.ResponseCode} ${gatewayMessage}`,
        );
        throw new BadRequestException(
          gatewayMessage || 'Cổng VTCPay từ chối hoàn tiền.',
        );
      }
    } else {
      throw new BadRequestException(
        'Phương thức thanh toán không hỗ trợ hoàn tiền qua cổng.',
      );
    }

    let descriptors: PaymentNotification[] = [];

    const result = await this.paymentRepository.manager.transaction(
      async (transactionManager: EntityManager) => {
        // atomic claim — a concurrent refund loses here and rolls back
        const claimed = await transactionManager.getRepository(Payment).update(
          { id: payment.id, status: PaymentStatus.SUCCESSFULLY },
          {
            status: PaymentStatus.REFUNDED,
            transactionID: gatewayTransId ?? payment.transactionID ?? null,
            message: gatewayMessage ?? description,
            order_payload: gatewayPayload,
          },
        );
        if (claimed.affected !== 1) {
          throw new BadRequestException(ALREADY_REFUNDED);
        }

        // REFUND bill — same shape as rent refundRent: positive
        // amount/points credited back to the user's wallet
        const nBill = new Bill();
        nBill.amount = bill.amount;
        nBill.points = bill.amount;
        nBill.action = BillAction.REFUND;
        nBill.type = BillType.BALANCE;
        nBill.userId = user.id;
        nBill.payment_id = payment.id;
        nBill.createdById = admin.id;
        nBill.description = description;
        await transactionManager.getRepository(Bill).save(nBill);

        // lock + atomic refund credit (same convention as refundRent)
        await this.walletService.lockWallet(transactionManager, user.id);
        const after = await this.walletService.adjust(
          transactionManager,
          user.id,
          { points: amount },
        );

        // devices read can stay non-locking — tokens only
        const gUser = await transactionManager.getRepository(User).findOne({
          where: { id: user.id },
          relations: ['devices'],
        });
        const devices = gUser?.devices ?? [];

        descriptors = [
          {
            devices,
            title: 'Thông báo hoàn tiền',
            body: `Giao dịch ${payment.referenceNumber} đã được hoàn tiền: +${amount} điểm. Điểm hiện tại của bạn là: ${after.points}.`,
          },
        ];

        return { walletPointsAfter: after.points };
      },
    );

    await this.flushNotifications(descriptors);

    return {
      payment: {
        id: payment.id,
        referenceNumber: payment.referenceNumber,
        status: PaymentStatus.REFUNDED,
        message: gatewayMessage ?? description,
        transactionID: gatewayTransId ?? payment.transactionID ?? null,
      },
      refund: {
        amount,
        points: amount,
        description,
        walletPointsAfter: result.walletPointsAfter,
        paymentType,
        refundedBy: admin.id,
      },
    };
  }

  async syncVTCPayOrderStatus(refNumber: string) {
    const payment = await getRepository(Payment).findOne({
      where: {
        referenceNumber: refNumber,
        paymentMethod: {
          paymentType: In([
            PaymentType.VTC_PAY,
            PaymentType.DOMESTIC_BANK,
            PaymentType.INTERNATIONAL_CARD,
          ]),
        },
      },
      relations: ['paymentMethod', 'bill', 'bill.user'],
    });

    if (!payment) throw new BadRequestException('Không tìm thấy giao dịch.');

    const pm: PaymentMethod = payment.paymentMethod;
    const payloadOrder = this.VTCPay.generateParamCheckOrder({ pm, refNumber });

    try {
      const order = await this.httpService.axiosRef.post(
        this.VTCPay.getOrderStatusUrl(),
        JSON.stringify(payloadOrder),
        {
          headers: {
            'Content-Type': 'application/json',
          },
        },
      );
      const data = order.data as IResponseOrder;
      const status = data?.ResponseCode;

      if (typeof status !== 'number') {
        throw new BadRequestException(
          'Không thể kiểm tra trạng thái thanh toan.',
        );
      }

      const orderInfo = data.ListOrderStatus?.[0];

      if (Number(status) === OrderStatus.SUCCESSFULLY) {
        if (payment.status !== PaymentStatus.SUCCESSFULLY) {
          let descriptors: PaymentNotification[] = [];

          // update payment status
          const result = await this.paymentRepository.manager.transaction(
            async (transactionManager: EntityManager) => {
              if (orderInfo?.Status === OrderRespStatus.SUCCESS) {
                descriptors = await this.settleSuccessfulTopUp(
                  transactionManager,
                  {
                    payment,
                    gatewayAmount: undefined,
                    transId: `${orderInfo?.OrderID}` || payment.transactionID,
                    message: orderInfo?.Description || payment.message,
                    rawPayload: orderInfo,
                  },
                );

                return {
                  status: orderInfo?.Status,
                  success: true,
                };
              }

              if (orderInfo?.Status === OrderRespStatus.NOT_EXISTS) {
                await this.markTopUpFailed(transactionManager, {
                  payment,
                  toStatus: PaymentStatus.CANCELLED,
                  transId: `${orderInfo?.OrderID}` || payment.transactionID,
                  message: orderInfo?.Description || payment.message,
                  rawPayload: orderInfo,
                });

                return {
                  status: orderInfo?.Status,
                  success: false,
                  messsage: 'Đơn hàng không tồn tại.',
                };
              }

              if (orderInfo?.Status === OrderRespStatus.NOT_SUCCESS) {
                await this.markTopUpFailed(transactionManager, {
                  payment,
                  toStatus: PaymentStatus.FAIL,
                  transId: `${orderInfo?.OrderID}` || payment.transactionID,
                  message: orderInfo?.Description || payment.message,
                  rawPayload: orderInfo,
                });

                return undefined;
              }
            },
          );

          await this.flushNotifications(descriptors);

          return result;
        }
      }

      if (Number(status) === OrderStatus.FAIL) {
        if (payment.status !== PaymentStatus.FAIL) {
          await this.paymentRepository.manager.transaction(
            (transactionManager: EntityManager) =>
              this.markTopUpFailed(transactionManager, {
                payment,
                toStatus: PaymentStatus.FAIL,
                transId: `${orderInfo?.OrderID}` || payment.transactionID,
                message: orderInfo?.Description || payment.message,
                rawPayload: orderInfo,
              }),
          );

          return {
            status: orderInfo?.Status,
            success: false,
          };
        }
      }

      return {
        status: orderInfo?.Status,
        success: false,
      };
    } catch (error) {
      throw new BadRequestException(error);
    }
  }

  async syncOrderStatus(refNumber: string) {
    const payment = await getRepository(Payment).findOne({
      where: {
        referenceNumber: refNumber,
      },
      relations: ['paymentMethod', 'bill', 'bill.user'],
    });

    if (!payment) throw new BadRequestException('Không tìm thấy giao dịch.');

    const pm: PaymentMethod = payment.paymentMethod;
    if (!pm)
      throw new BadRequestException('Không tìm thấy phương thức thanh toán.');

    if (
      pm.paymentType === PaymentType.VTC_PAY ||
      pm.paymentType === PaymentType.DOMESTIC_BANK ||
      pm.paymentType === PaymentType.INTERNATIONAL_CARD
    ) {
      const payloadOrder = this.VTCPay.generateParamCheckOrder({
        pm,
        refNumber,
      });

      try {
        const order = await this.httpService.axiosRef.post(
          this.VTCPay.getOrderStatusUrl(),
          JSON.stringify(payloadOrder),
          {
            headers: {
              'Content-Type': 'application/json',
            },
          },
        );
        const data = order.data as IResponseOrder;
        const status = data?.ResponseCode;

        if (typeof status !== 'number') {
          throw new BadRequestException(
            'Không thể kiểm tra trạng thái thanh toan.',
          );
        }

        const orderInfo = data.ListOrderStatus?.[0];

        if (Number(status) === OrderStatus.SUCCESSFULLY) {
          if (payment.status !== PaymentStatus.SUCCESSFULLY) {
            let descriptors: PaymentNotification[] = [];

            // update payment status
            const result = await this.paymentRepository.manager.transaction(
              async (transactionManager: EntityManager) => {
                if (orderInfo?.Status === OrderRespStatus.SUCCESS) {
                  descriptors = await this.settleSuccessfulTopUp(
                    transactionManager,
                    {
                      payment,
                      gatewayAmount: undefined,
                      transId: `${orderInfo?.OrderID}` || payment.transactionID,
                      message: orderInfo?.Description || payment.message,
                      rawPayload: orderInfo,
                    },
                  );

                  return {
                    status: orderInfo?.Status,
                    success: true,
                  };
                }

                if (orderInfo?.Status === OrderRespStatus.NOT_EXISTS) {
                  await this.markTopUpFailed(transactionManager, {
                    payment,
                    toStatus: PaymentStatus.CANCELLED,
                    transId: `${orderInfo?.OrderID}` || payment.transactionID,
                    message: orderInfo?.Description || payment.message,
                    rawPayload: orderInfo,
                  });

                  return {
                    status: orderInfo?.Status,
                    success: false,
                    messsage: 'Đơn hàng không tồn tại.',
                  };
                }

                if (orderInfo?.Status === OrderRespStatus.NOT_SUCCESS) {
                  await this.markTopUpFailed(transactionManager, {
                    payment,
                    toStatus: PaymentStatus.FAIL,
                    transId: `${orderInfo?.OrderID}` || payment.transactionID,
                    message: orderInfo?.Description || payment.message,
                    rawPayload: orderInfo,
                  });

                  return {
                    status: orderInfo?.Status,
                    success: false,
                    messsage: 'Đơn hàng không thành công.',
                  };
                }
              },
            );

            await this.flushNotifications(descriptors);

            return result;
          }
        }

        if (Number(status) === OrderStatus.FAIL) {
          if (payment.status !== PaymentStatus.FAIL) {
            await this.paymentRepository.manager.transaction(
              (transactionManager: EntityManager) =>
                this.markTopUpFailed(transactionManager, {
                  payment,
                  toStatus: PaymentStatus.FAIL,
                  transId: `${orderInfo?.OrderID}` || payment.transactionID,
                  message: orderInfo?.Description || payment.message,
                  rawPayload: orderInfo,
                }),
            );

            return {
              status: orderInfo?.Status,
              success: false,
            };
          }
        }

        if (!payment.order_payload) {
          await this.paymentRepository.update(
            { id: payment.id },
            {
              order_payload: (data ? JSON.stringify(data) : null) as any,
            },
          );
        }

        return {
          status: orderInfo?.Status,
          success: false,
        };
      } catch (error) {
        throw new BadRequestException(error);
      }
    }

    if (pm.paymentType === PaymentType.MOMO) {
      try {
        const payloadMomoOrder = this.MoMo.generateCheckOrderParam({
          lang: 'vi',
          orderId: refNumber,
          requestId: `${Date.now()}`,
        });
        const { checkOrderParam, checkOrderUrl } =
          this.MoMo.generateCheckOrderUrl(payloadMomoOrder);
        const order = await this.httpService.axiosRef.post(
          checkOrderUrl,
          JSON.stringify(checkOrderParam),
          {
            headers: {
              'Content-Type': 'application/json',
            },
          },
        );
        const data = order.data;

        if (!this.MoMo.verifyQueryResponseSignature(data)) {
          throw new BadRequestException('Invalid MoMo query signature.');
        }

        const resultCode = Number(data?.resultCode);

        if (resultCode === MomoPaymentResult.SUCCESS) {
          let descriptors: PaymentNotification[] = [];
          const result = await this.paymentRepository.manager.transaction(
            async (transactionManager: EntityManager) => {
              descriptors = await this.settleSuccessfulTopUp(
                transactionManager,
                {
                  payment,
                  gatewayAmount: Number(data?.amount),
                  transId: data?.transId ? `${data.transId}` : '0',
                  message: data?.message || null,
                  rawPayload: data ? JSON.stringify(data) : null,
                },
              );

              return {
                status: resultCode,
                success: true,
              };
            },
          );

          await this.flushNotifications(descriptors);

          return result;
        }

        if (resultCode === MomoPaymentResult.CANCELLED) {
          await this.paymentRepository.manager.transaction(
            (transactionManager: EntityManager) =>
              this.markTopUpFailed(transactionManager, {
                payment,
                toStatus: PaymentStatus.CANCELLED,
                transId: data?.transId ? `${data.transId}` : '0',
                message: data?.message || null,
                rawPayload: data ? JSON.stringify(data) : null,
              }),
          );

          return {
            status: resultCode,
            success: false,
          };
        }

        if (
          resultCode === MomoPaymentResult.AUTHENTICATE_FAIL ||
          resultCode === MomoPaymentResult.DENIED
        ) {
          await this.paymentRepository.manager.transaction(
            (transactionManager: EntityManager) =>
              this.markTopUpFailed(transactionManager, {
                payment,
                toStatus: PaymentStatus.FAIL,
                transId: data?.transId ? `${data.transId}` : '0',
                message: data?.message || null,
                rawPayload: data ? JSON.stringify(data) : null,
              }),
          );

          return {
            status: resultCode,
            success: false,
          };
        }

        // 1000 / 1005 / unknown — stay PENDING, persist payload only
        await this.paymentRepository.manager.transaction(
          async (transactionManager: EntityManager) => {
            const claimed = await this.transitionPendingPayment(
              transactionManager,
              payment,
              PaymentStatus.PENDING,
              {
                transactionID: data?.transId ? `${data.transId}` : '0',
                message: data?.message || null,
                order_payload: data ? JSON.stringify(data) : null,
              },
            );
            if (!claimed) {
              await this.savePayloadOnly(
                transactionManager,
                payment,
                data ? JSON.stringify(data) : null,
              );
            }
          },
        );

        return {
          status: resultCode,
          success: false,
        };
      } catch (error) {
        throw new BadRequestException(error);
      }
    }
  }
}
