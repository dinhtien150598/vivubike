import PaymentMethod from './entities/paymentMethod.entity';

export enum Display {
  ON = 'ON',
  OFF = 'OFF',
}

export enum PaymentType {
  VTC_PAY = 'VTCPay',
  DOMESTIC_BANK = 'DomesticBank',
  INTERNATIONAL_CARD = 'InternationalCard',
  MOMO = 'MoMo',
}

export enum Status {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
}

export enum PaymentStatus {
  SUCCESSFULLY = 'SUCCESSFULLY',
  FAIL = 'FAIL',
  PENDING = 'PENDING',
  CANCELLED = 'CANCELLED',
  REFUNDED = 'REFUNDED',
}

export enum CountryCode {
  VN = 'VN',
}

export enum Currency {
  VND = 'VND',
  USD = 'USD',
}

export enum Language {
  VI = 'vi',
  EN = 'en',
}

export enum MerchantType {
  APP = 'APP',
  WEBSITE = 'WEBSITE',
}

export enum OrderStatus {
  INIT = 0,
  FAIL = -1,
  SUCCESSFULLY = 1,
  DUPLICATE = -21,
  PENDING = -99,
  NOT_FOUND = 404,
  PAYMENT_FAIL = -9,
}

export enum OrderMessage {
  SUCCESSFULLY = 'Giao dịch thành công',
  FAIL = 'Giao dịch thất bại',
  DUPLICATE = 'Đơn hàng bị trùng',
  PENDING = 'Giao dịch đang chờ xử lý',
  NOT_SUCCESS = 'Giao dịch không thành công hoặc không hợp lệ',
  WRONG_SIGN = 'Chữ ký không hợp lệ',
  NOT_FOUND = 'Giao dịch không tồn tại',
  CANCELLED = 'Hủy giao dịch do không tim thấy/ không hợp lệ',
  PENDING_REFUND = 'Giao dịch đang chờ hoàn tiền',
  REFUND = 'Giao dịch đã hoàn tiền',
  CANCELLED_REFUND = 'Hủy giao dịch hoàn tiền',
  FAIL_REFUND = 'Giao dịch hoàn tiền thất bại',
  DIFF_AMOUNT = 'Số điểm nạp không khớp với điểm giao dịch.',
}

export enum OrderRespStatus {
  NOT_SUCCESS = 0,
  SUCCESS = 1, // thành công
  FAIL = 2, // thất bại
  REFUND = 4, // hoàn tiền
  PENDING_REFUND = 5, // chờ duyệt hoàn tiền
  CANCEL_REFUND = 6, // hủy yc hoàn tiền
  NOT_EXISTS = -701, // < 0, mã đối tác không hợp lệ
  WRONG_SIGN = -1002,
  DOUBT = 3, // nghi vấn
}

export enum RefundRespStatus {
  SUCCESSFULLY = 100, // hoàn tiền thành công
  SEND_REQUEST_SUCCESSFULLY = 1, // gửi yc hoàn tiền thành công, chờ xác nhận
  SEND_REQUEST_FAIL = -1, // gửi yc hoàn tiền thất bại.
  ERROR = 0, // lỗi hệ thống, thất bại
}

export interface ICheckoutStatus {
  amount: string;
  message: string;
  payment_type: string;
  reference_number: string;
  status: string;
  trans_ref_no: string;
  website_id: string;
  signature: string;
}

export interface ICheckoutOrder {
  amount: string;
  message?: string;
  payment_type?: string;
  reference_number: string;
  status: string;
  trans_ref_no: string;
  website_id: string;
}

export interface ISignature {
  amount: number;
  country?: CountryCode;
  currency: Currency;
  language?: Language;
  payment_type?: string;
  reference_number: string;
  website_id: number;
}

export interface IResponseOrder {
  ResponseCode: number;
  Description?: null | any;
  Extend?: null | any;
  ListOrderStatus: IListOrderStatus[];
}

interface IListOrderStatus {
  Status: number;
  OrderID: number;
  OrderCode: string;
  Description: string;
}

export interface ICheckoutCache extends PaymentMethod {
  userId: number;
  couponId: number | null;
}
