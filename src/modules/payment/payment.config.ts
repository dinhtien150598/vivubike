/**
 * Lazy gateway configuration — read at call time (not module import)
 * so tests and different environments can vary the values.
 */
export const paymentConfig = {
  get storeId(): string {
    return process.env.PAYMENT_STORE_ID || 'ViVuBike';
  },
  get vtcpayBaseUrl(): string {
    return process.env.BASE_VTCPAY_URL || '';
  },
  get vtcpaySecurityCode(): string {
    return process.env.WEBSITE_SECURITY_CODE || '';
  },
  get vtcpayMd5KeySign(): string {
    return process.env.MD5_KEY_SIGN || '';
  },
  get vtcpayWebId(): number {
    return Number(process.env.VTCPAY_WEBID) || 0;
  },
  get momoBaseUrl(): string {
    return process.env.BASE_MOMO_URL || '';
  },
  get momoPartnerCode(): string {
    return process.env.MOMO_PARTNER_CODE || '';
  },
  get momoAccessKey(): string {
    return process.env.MOMO_ACCESS_KEY || '';
  },
  get momoSecretKey(): string {
    return process.env.MOMO_SECRET_KEY || '';
  },
  get momoIpnUrl(): string {
    return process.env.MOMO_IPN_URL || '';
  },
  get momoRedirectUrl(): string {
    return process.env.MOMO_REDIRECT_URL || '';
  },
  get momoRedirectAppUrl(): string {
    return process.env.MOMO_REDIRECT_APP_URL || '';
  },
};
