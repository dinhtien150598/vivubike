export enum TicketType {
  DAY = 'DAY',
  BLOCK = 'BLOCK',
  /**
   * Task 2.6 — vé tháng: mua 1 lần dùng trong 30 ngày, KHÔNG tiêu thụ
   * per-ride (unlock gắn vào pass đang hiệu lực), overtime vẫn tính
   * per-ride như mọi loại vé khác.
   */
  MONTH = 'MONTH',
}

export enum TicketStatus {
  NOT_USED = 'NOT_USED',
  USED = 'USED',
  CANCELLED = 'CANCELLED',
}

export const DEFAULT_PRICE = 50000;

/** Task 2.6 — giá mặc định vé tháng khi seed (admin chỉnh được sau). */
export const MONTH_TICKET_PRICE = 300000;

/** Task 2.6 — cửa sổ hiệu lực vé tháng kể từ lúc mua. */
export const MONTH_PASS_DURATION_DAYS = 30;
