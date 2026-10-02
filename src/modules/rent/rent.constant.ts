export const MAX_RENT = 5;
export const MIN_POINTS_TO_PAYMENT = 20000; // 20k VND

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
