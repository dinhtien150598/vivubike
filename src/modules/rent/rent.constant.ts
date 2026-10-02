export const MAX_RENT = 5;
export const MIN_POINTS_TO_PAYMENT = 20000; // 20k VND

/**
 * Product rule (ticket-flow redesign 2026-10-02) — giờ mở khoá MỚI chỉ
 * nằm trong khung 0:00 → RENTAL_END_HOUR (mặc định 22h, giờ VN). Chuyến
 * ĐANG ĐI qua khung không bị ép kết thúc. Gate đọc env TỪNG request:
 *   RENTAL_TIME_GATE  'on' (mặc định) | 'off' (tắt cho e2e/CI)
 *   RENTAL_END_HOUR   giờ đóng khung thuê, default 22
 */
export const DEFAULT_RENTAL_END_HOUR = 22;

/**
 * Helper thuần cho gate giờ thuê (unit-tested). Cửa sổ luôn mở từ 0:00,
 * đóng tại `endHour`: cho phép khi hourVN < endHour. endHour = 0/24 nghĩa
 * là mở cả ngày; giờ ngoài 0..23 được chuẩn hoá (span "0h→2h" vẫn đúng:
 * chỉ 0..1 được thuê, 22/23 bị chặn).
 */
export function isWithinRentalHours(hourVN: number, endHour: number): boolean {
  const end = ((Math.trunc(endHour) % 24) + 24) % 24;
  if (end === 0) return true; // cửa sổ cả ngày
  const hour = ((Math.trunc(hourVN) % 24) + 24) % 24;
  return hour < end;
}

// Roadmap 2.4 — thưởng giới thiệu cho referrer khi người được giới thiệu
// hoàn thành chuyến đi COMPLETED đầu tiên. Điểm thường (spendable ngay) —
// product có thể đổi sang promotionPoints sau.
export const REFERRAL_REWARD_POINTS = 50000; // 50k VND

export const STARTRENT_BLOCK_RADIUS = 20;
export const ENDRENT_BLOCK_RADIUS = 20;

// rent
export enum PaymentStatus {
  UNPAID = 'UNPAID', // chưa trả
  PAID = 'PAID', // đã trả
  FAILED = 'FAILED', // thất bại/hủy
  SUCCESS = 'SUCCESS', // thành công
}

export enum RentStatus {
  ACTIVE = 'ACTIVE', // đang hoạt động
  TEMPORARY = 'TEMPORARY', // khóa tạm
  COMPLETED = 'COMPLETED', // hoàn thành
  PENDING_RENT = 'PENDING_RENT', // đang thuê
  CANCELLED = 'CANCELLED', // hủy
  REFUND = 'REFUND', // hoàn tiền
  PENDING_RETURN = 'PENDING_RETURN', // chờ trả xe
}

export enum StateRent {
  ACTIVE = 'Xe đang di chuyển',
  TEMPORARY = 'Xe đang khóa tạm',
  PENDING_RETURN = 'Đang thực hiện trả xe',
  PENDING_RENT = 'Đang thực hiện thuê xe',
  PENDING_REFUND = 'Đang thực hiện hoàn tiền thuê xe',
}

export enum StateBicycle {
  LOCKED = 'Đã khóa',
  UNLOCKED = 'Đang mở',
}

export interface CalculateJourney {
  totalMinutesGo: number;
  totalMinutesAllow: number;
  totalMinutesOTAllow: number;
  firstOT: number;
  price: number;
  overTimePrice: number;
  canLogReport: boolean;
}

// Rent trace
export enum StateRentTrace {
  START_RENT = 'START_RENT',
  UNLOCK_TEMP = 'UNLOCK_TEMP',
  END_RENT = 'END_RENT',
  PACKAGE_LOCK = 'PACKAGE_LOCK',
  TEMPORARY = 'TEMPORARY',
}

export enum StatusRentTrace {
  SUCCESS = 'SUCCESS',
  IN_PROGESS = 'IN_PROGESS',
  FAIL = 'FAIL',
}

export enum MessageRentTrace {
  SUCCESS = 'Thành công',
  NOT_CONNECT = 'Khóa không có kết nối đến server',
  BATTERY_NOT_AVAILABLE = 'Pin của khóa không khả dụng (<20%)',
  NO_GPS = 'Khóa không có tín hiệu GPS',
  LOCK_STATE_OPEN = 'Trạng thái khóa đang mở',
  NO_REALTIME_LOCATION = 'Khóa không lấy được vị trí realtime',
  USER_LOCATION_NOT_VALID = 'Vị trí người dùng không hợp lệ (>300m)',
  NOT_GET_UNLOCK_PACKAGE = 'Chưa nhận bản tin mở khóa',

  // package
  NO_PACKAGE_MESSAGE = 'Không nhận được phản hồi gói tin từ server khóa',
  NO_PACKAGE_STATUS = 'Không nhận được phản hồi gói tin trạng thái khóa từ server khóa',
  NO_PACKAGE_REALTIME_LOCATION = 'Không nhận được phản hồi gói tin vị trí realtime từ server khóa',
  NO_PACKAGE_UNLOCK_MESSAGE = 'Không nhận được phản hồi gói tin mở khóa từ server khóa',

  ERROR_RENT = 'Có lỗi tạo thuê xe',
  ERROR_UNLOCK_TEMP = 'Có lỗi mở khóa tạm xe',
  UNLOCK_SUCCESSFULLY = 'Mở khóa xe thành công',
  RETURN_BICYCLE_SUCCESSFULLY = 'Trả xe thành công',
  SEND_COMMAND_STATUS_SUCCESSFULLY = 'Gửi lệnh status khóa thành công',
}
