export enum BillAction {
  RECHARGE_POINT = 'RECHARGE_POINT', // Nạp điểm
  BUY_TICKET_DAY = 'BUY_TICKET_DAY', // Mua vé ngày
  BUY_TICKET_BLOCK = 'BUY_TICKET_BLOCK', // Mua vé block
  BUY_TICKET_MONTH = 'BUY_TICKET_MONTH', // Task 2.6 — Mua vé tháng
  PAY_RENT = 'PAY_RENT', // Thuê xe
  SHARE_POINT = 'SHARE_POINT', // Chia sẻ điểm
  RECEIVE_POINT = 'RECEIVE_POINT', // Nhận điểm
  EVICT_POINT = 'EVICT_POINT', // Thu hồi điểm
  REFUND = 'REFUND', // hoàn tiền
  ADMIN_DEPOSIT_USER_POINT = 'ADMIN_DEPOSIT_USER_POINT', // Admin nạp điểm user
  CANCEL_PENDING_RENT = 'CANCEL_PENDING_RENT', // Huỷ chuyến đi,
  DEBT_POINT_PAY = 'DEBT_POINT_PAY', // Thanh toán nợ điểm
  REFERRAL_REWARD = 'REFERRAL_REWARD', // Thưởng giới thiệu (chuyến COMPLETED đầu tiên của người được giới thiệu)
  /**
   * Ticket-flow redesign 2026-10-02 — phạt +15.000 điểm khi quá ngày
   * chưa trả xe (sweeper hằng ngày, exactly-once per rent per ngày qua
   * guard bill; KHÔNG tự kết thúc chuyến — product chỉ yêu cầu tính tiền).
   */
  OVERDAY_PENALTY = 'OVERDAY_PENALTY', // Phạt quá ngày chưa trả xe
}

export enum BillType {
  BALANCE = 'BALANCE', // Tài khoản chính
  PROMOTION = 'PROMOTION', // Tài khoản khuyến mãi
  BOTH = 'BOTH', // Cả 2
}

export enum TransactionType {
  REVENUE = 'REVENUE', // Giao dịch tính doanh thu
  NO_REVENUE = 'NO_REVENUE', // Giao dịch không tính doanh thu
}
