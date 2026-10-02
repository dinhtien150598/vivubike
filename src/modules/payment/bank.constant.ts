import 'dotenv/config';
import { PaymentType } from './payment.constant';

// NaN-safe: CI/seeds run without VTCPAY_WEBID — the column is nullable.
const webId = Number.isFinite(+process.env.VTCPAY_WEBID)
  ? +process.env.VTCPAY_WEBID
  : null;
const receiverAccount = process.env.VTCPAY_RECEIVER_ACCOUNT;

export interface IPaymentMethod {
  paymentType: PaymentType;
  method: string;
  intergratedID?: number;
  receiverAccount?: string;
  description: string;
}

export const domesticBanks = [
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'Vietcombank',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng Ngoại Thương Việt Nam',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'Techcombank',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng Kỹ thương Việt Nam',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'MB',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng Quân Đội MB',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'Vietinbank',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng Công thương Việt Nam Vietinbank',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'Agribank',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Agribank - Ngân hàng Nông nghiệp & Phát triển Nông thôn',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'DongABank',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng Đông Á',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'Oceanbank',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng Đại Dương Ocean Bank',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'BIDV',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng Đầu tư và Phát triển Việt Nam BIDV',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'SHB',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng Sài Gòn - Hà Nội SHB',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'VIB',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng Quốc tế VIB',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'MaritimeBank',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng Hàng Hải Việt Nam Maritime Bank',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'Eximbank',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng Xuất Nhập Khẩu Việt Nam Eximbank',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'ACB',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng Á Châu ACB',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'HDBank',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng Phát Triển Nhà TP. Hồ Chí Minh HDBank',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'NamABank',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng Nam Á Nam A Bank',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'SaigonBank',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng Sài Gòn Công Thương SAIGONBANK',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'Sacombank',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng Sài Gòn Thương Tín Sacombank',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'VietABank',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng Việt Á VietABank',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'VPBank',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng Việt Nam Thịnh Vượng VPBank',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'TienPhongBank',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng TMCP Tiên Phong TienPhongBank',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'SeaABank',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng Đông Nam Á SeABank',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'PGBank',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng Thương mại Cổ phần Xăng dầu Petrolimex PGBank',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'NCB',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng TMCP Quốc dân',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'GPBank',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng Thương mại TNHH MTV Dầu khí Toàn Cầu',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'BACABANK',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Bac A Bank',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'OCB',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Phương Đông',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'LienVietPostBank',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng TMCP Bưu Điện Liên Việt',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'ABBANK',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng TMCP An Bình',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'PVcomBank',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng TMCP Đại Chúng PVcomBank',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'BVB',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng TMCP Bảo Việt',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'SCBBank',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng TMCP Sai Gon Bank',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'KienLongBank',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng TMCP Kiên Long',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'VRB',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng Liên doanh Việt - Nga',
  },
  {
    paymentType: PaymentType.DOMESTIC_BANK,
    method: 'PublicBank',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Ngân hàng Public Việt Nam',
  },
];

export const internationalCards = [
  {
    paymentType: PaymentType.INTERNATIONAL_CARD,
    method: 'Master',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Master',
  },
  {
    paymentType: PaymentType.INTERNATIONAL_CARD,
    method: 'Visa',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Visa',
  },
  {
    paymentType: PaymentType.INTERNATIONAL_CARD,
    method: 'Jcb',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Jcb',
  },
];

export const vtcPay = [
  {
    paymentType: PaymentType.VTC_PAY,
    method: 'VTCPAY',
    intergratedID: webId,
    receiverAccount: receiverAccount,
    description: 'Thanh toán qua VTCPay',
  },
];

export const Momo = [
  {
    paymentType: PaymentType.MOMO,
    method: 'MoMo',
    intergratedID: null,
    receiverAccount: null,
    description: 'Thanh toán bằng ví MoMo',
  },
];
