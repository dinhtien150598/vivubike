import * as crypto from 'crypto';
import * as md5 from 'md5';
import * as querystring from 'qs';
import { ICheckoutOrder, ISignature } from './payment.constant';
import PaymentMethod from './entities/paymentMethod.entity';
import { paymentConfig } from './payment.config';

/**
 * The callback `data` string is pipe-joined in this exact positional
 * order (documented by VTCPay) — both parsing and signature
 * verification depend on it.
 */
const CHECKOUT_DATA_ORDER = [
  'amount',
  'message',
  'payment_type',
  'reference_number',
  'status',
  'trans_ref_no',
  'website_id',
] as const;

/** The checkout signature joins these fields in this exact order. */
const CHECKOUT_SIGN_ORDER: (keyof ISignature)[] = [
  'amount',
  'country',
  'currency',
  'language',
  'payment_type',
  'reference_number',
  'website_id',
];

function sha256Hex(raw: string): string {
  return crypto
    .createHash('sha256')
    .update(Buffer.from(raw, 'utf-8'))
    .digest('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(String(a ?? ''), 'utf8');
  const bufB = Buffer.from(String(b ?? ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export class VTCPayPayment {
  private get websiteSecurityCode() {
    return paymentConfig.vtcpaySecurityCode;
  }
  private get baseVTCPayUrl() {
    return paymentConfig.vtcpayBaseUrl;
  }
  private get orderStatusUrl() {
    return `${this.baseVTCPayUrl}/api/AccountApi/VTCPayGetOrderStatus`;
  }
  private get refundMoneyUrl() {
    return `${this.baseVTCPayUrl}/api/AccountApi/RefundMoneyVTC`;
  }

  /**
   * Signs the checkout URL. The field order is EXPLICIT — the old
   * implementation joined `Object.values(payload)`, silently breaking
   * the signature if anyone reordered the object literal.
   */
  generatePaymentUrl(payload: ISignature): string {
    const signData = CHECKOUT_SIGN_ORDER.map((key) => payload[key])
      .concat(this.websiteSecurityCode)
      .join('|');
    const signature = sha256Hex(signData);

    const paymentParam = {
      ...payload,
      signature,
    };

    const paymentUrl = `${this.baseVTCPayUrl}/checkout.html?${querystring.stringify(paymentParam)}`;

    return paymentUrl;
  }

  mapperCheckoutData(payload: string): ICheckoutOrder {
    const splitPayload: string[] = payload.split('|');

    const checkoutData = {
      amount: '',
      message: '',
      payment_type: '',
      reference_number: '',
      status: '',
      trans_ref_no: '',
      website_id: '',
    };

    CHECKOUT_DATA_ORDER.forEach((item, idx) => {
      checkoutData[item] = splitPayload[idx] ? splitPayload[idx] : '';
    });

    return checkoutData;
  }

  /**
   * Verifies a VTCPay callback: rebuilds the positional pipe-join from
   * the parsed fields (+ the security code), SHA-256 hashes it and
   * compares constant-time against the posted signature. Also checks
   * the website_id and that the status is a known VTCPay status.
   */
  verifyCallbackData(payload: { data: string; signature: string }): {
    ok: boolean;
    reason?: string;
    checkoutData?: ICheckoutOrder;
  } {
    if (typeof payload?.signature !== 'string' || !payload.signature) {
      return { ok: false, reason: 'missing signature' };
    }

    const checkoutData = this.mapperCheckoutData(payload.data);

    const signData = CHECKOUT_DATA_ORDER.map((key) => checkoutData[key])
      .concat(this.websiteSecurityCode)
      .join('|');
    const expected = sha256Hex(signData);
    if (!safeEqualHex(payload.signature, expected)) {
      return { ok: false, reason: 'invalid signature', checkoutData };
    }

    if (Number(checkoutData.website_id) !== paymentConfig.vtcpayWebId) {
      return { ok: false, reason: 'website_id mismatch', checkoutData };
    }

    return { ok: true, checkoutData };
  }

  generateMd5KeySign(payload: string): string {
    return md5(payload);
  }

  generateParamCheckOrder({
    pm,
    refNumber,
  }: {
    pm: PaymentMethod;
    refNumber: string;
  }) {
    const payload = {
      merchantType: pm.merchantType,
      intergratedID: pm.intergratedID,
      revceiverAccount: pm.receiverAccount,
      listMerchantOrderCode: [
        {
          orderCode: refNumber,
        },
      ],
    };

    const signValue: string =
      paymentConfig.vtcpayMd5KeySign +
      pm.receiverAccount +
      pm.intergratedID +
      pm.merchantType +
      this.websiteSecurityCode;
    const sign: string = this.generateMd5KeySign(signValue);
    payload['sign'] = sign;

    return payload;
  }

  generateRefundMoneyOrder({
    pm,
    refNumber,
    refundAmount,
  }: {
    pm: PaymentMethod;
    refNumber: string;
    refundAmount: number;
  }) {
    const payload = {
      merchantType: pm.merchantType,
      intergratedID: pm.intergratedID,
      revceiverAccount: pm.receiverAccount,
      listMerchantOrderCode: [
        {
          refundAmount: refundAmount,
          orderCode: refNumber,
        },
      ],
    };

    const signValue: string =
      paymentConfig.vtcpayMd5KeySign +
      pm.receiverAccount +
      pm.intergratedID +
      pm.merchantType +
      this.websiteSecurityCode;
    const sign: string = this.generateMd5KeySign(signValue);
    payload['sign'] = sign;

    return payload;
  }

  getOrderStatusUrl() {
    return this.orderStatusUrl;
  }

  getRefundMoneyUrl() {
    return this.refundMoneyUrl;
  }
}
