import * as crypto from 'crypto';
import * as querystring from 'querystring';
import { paymentConfig } from './payment.config';

export interface PayloadPayment {
  partnerName?: string;
  storeId?: string;
  requestId: string;
  amount: number;
  orderId: string;
  orderInfo: string;
  requestType: string;
  extraData: string;
  items?: Record<string, any>[];
  userInfo?: Record<string, any>;
  autoCapture?: boolean;
  lang?: string;
}

export interface PaymentParam extends PayloadPayment {
  partnerCode: string;
  accessKey: string;
  redirectUrl: string;
  ipnUrl: string;
}

export interface RespPaymentUrl {
  partnerCode: string;
  orderId: string;
  requestId: string;
  amount: number;
  responseTime: number;
  message: string;
  resultCode: number;
  payUrl: string;
  deeplink: string;
  qrCodeUrl: string;
}

export interface CheckOrderParam {
  partnerCode?: string;
  requestId: string;
  orderId: string;
  lang: string;
  signature?: string;
}

/**
 * Body for the MoMo v2 Refund API (POST /v2/gateway/api/refund).
 * `transId` is the gateway transaction id of the ORIGINAL payment.
 */
export interface RefundParam {
  requestId: string;
  orderId: string;
  amount: number;
  transId: string;
  description?: string;
  lang?: string;
  signature?: string;
}

export enum MomoPaymentResult {
  SUCCESS = 0,
  DENIED = 11,
  AUTHENTICATE_FAIL = 13,
  CANCELLED = 1006,
  PENDING = 1000,
  ORDER_EXPIRED = 1005,
}

/**
 * Fields (alphabetical) that make up the MoMo v2 IPN / query-response
 * signature: HMAC_SHA256(secretKey, k=v&k=v...).
 */
const IPN_SIGNATURE_FIELDS = [
  'accessKey',
  'amount',
  'extraData',
  'message',
  'orderId',
  'orderInfo',
  'orderType',
  'partnerCode',
  'payType',
  'requestId',
  'responseTime',
  'resultCode',
  'transId',
] as const;

function hmacSha256Hex(secret: string, raw: string): string {
  return crypto.createHmac('sha256', secret).update(raw).digest('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(String(a ?? ''), 'utf8');
  const bufB = Buffer.from(String(b ?? ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export class MoMoPayment {
  private get accessKey() {
    return paymentConfig.momoAccessKey;
  }
  private get secretKey() {
    return paymentConfig.momoSecretKey;
  }
  private get baseUrl() {
    return paymentConfig.momoBaseUrl;
  }
  private get partnerCode() {
    return paymentConfig.momoPartnerCode;
  }
  private get ipnUrl() {
    return paymentConfig.momoIpnUrl;
  }
  private get redirectUrl() {
    return paymentConfig.momoRedirectUrl;
  }
  private get redirectUrlToApp() {
    return paymentConfig.momoRedirectAppUrl;
  }

  generatePaymentParam(payload: PayloadPayment): PaymentParam {
    return {
      partnerCode: this.partnerCode,
      accessKey: this.accessKey,
      ...payload,
      ipnUrl: this.ipnUrl,
      redirectUrl: this.redirectUrl,
    };
  }

  generatePaymentUrl(payload: PaymentParam) {
    const signature = this.generateSignature(payload);
    const paymentParam = {
      ...payload,
      signature,
    };
    const createOrderUrl = `${this.baseUrl}/v2/gateway/api/create`;

    return {
      createOrderUrl,
      paymentParam,
    };
  }

  generateCheckOrderParam(payload: CheckOrderParam) {
    return {
      partnerCode: this.partnerCode,
      accessKey: this.accessKey,
      ...payload,
    };
  }

  generateCheckOrderUrl(payload: CheckOrderParam) {
    const signature = this.generateSignatureCheckOrder(payload);
    const checkOrderUrl = `${this.baseUrl}/v2/gateway/api/query`;
    const checkOrderParam = {
      ...payload,
      signature,
    };

    return {
      checkOrderUrl,
      checkOrderParam,
    };
  }

  /**
   * Builds the signed body for the MoMo v2 Refund API
   * (POST /v2/gateway/api/refund). The raw signature joins
   * accessKey/amount/description/orderId/partnerCode/requestId/transId
   * alphabetically — unlike the create flow there is NO ipnUrl or
   * redirectUrl.
   */
  generateRefundUrl(payload: RefundParam) {
    const signature = this.generateSignatureRefund(payload);
    const refundUrl = `${this.baseUrl}/v2/gateway/api/refund`;
    const refundParam = {
      partnerCode: this.partnerCode,
      ...payload,
      signature,
    };

    return {
      refundUrl,
      refundParam,
    };
  }

  generateSignature(payload: PaymentParam): string {
    const {
      partnerCode,
      accessKey,
      amount,
      extraData,
      orderId,
      orderInfo,
      requestId,
      requestType,
      ipnUrl,
      redirectUrl,
    } = payload;

    const rawSignature = `accessKey=${accessKey}&amount=${amount}&extraData=${extraData}&ipnUrl=${ipnUrl}&orderId=${orderId}&orderInfo=${orderInfo}&partnerCode=${partnerCode}&redirectUrl=${redirectUrl}&requestId=${requestId}&requestType=${requestType}`;

    return hmacSha256Hex(this.secretKey, rawSignature);
  }

  generateSignatureCheckOrder(payload): string {
    const { partnerCode, accessKey, orderId, requestId } = payload;

    const rawSignature = `accessKey=${accessKey}&orderId=${orderId}&partnerCode=${partnerCode}&requestId=${requestId}`;

    return hmacSha256Hex(this.secretKey, rawSignature);
  }

  /**
   * Signs a refund request: alphabetical
   * accessKey, amount, description, orderId, partnerCode, requestId,
   * transId (MoMo v2 Refund API scheme).
   */
  generateSignatureRefund(payload: RefundParam): string {
    const { amount, description, orderId, requestId, transId } = payload;

    const rawSignature = `accessKey=${this.accessKey}&amount=${amount}&description=${description ?? ''}&orderId=${orderId}&partnerCode=${this.partnerCode}&requestId=${requestId}&transId=${transId}`;

    return hmacSha256Hex(this.secretKey, rawSignature);
  }

  /**
   * Shared 13-field constant-time signature check — used for IPN
   * bodies, query responses and refund responses alike. Also rejects
   * bodies from a different partnerCode.
   */
  private verifyFieldsSignature(payload: Record<string, any>): boolean {
    if (payload?.partnerCode !== this.partnerCode) return false;
    if (typeof payload?.signature !== 'string') return false;

    const raw = IPN_SIGNATURE_FIELDS.map(
      (field) => `${field}=${payload[field] ?? ''}`,
    ).join('&');
    const expected = hmacSha256Hex(this.secretKey, raw);

    return safeEqualHex(payload.signature, expected);
  }

  /**
   * Verifies an IPN body (POST /payment/momo/callback). The 13 fields
   * must be joined alphabetically and compared constant-time. Also
   * rejects bodies from a different partnerCode.
   */
  verifyIpnSignature(payload: Record<string, any>): boolean {
    return this.verifyFieldsSignature(payload);
  }

  /**
   * Verifies a MoMo query-order response (syncOrderStatus flow) — the
   * gateway signs query results with the same 13-field scheme.
   */
  verifyQueryResponseSignature(response: Record<string, any>): boolean {
    return this.verifyFieldsSignature(response);
  }

  /**
   * Verifies a MoMo refund response (admin refund flow) — the gateway
   * signs refund results with the same 13-field scheme as the IPN.
   */
  verifyRefundResponseSignature(response: Record<string, any>): boolean {
    return this.verifyFieldsSignature(response);
  }

  getUrlRedirectToApp(payload: Record<string, any>) {
    const urlString = querystring.stringify(payload);
    return `${this.redirectUrlToApp}?${urlString}`;
  }
}
