/** Queue for the periodic trip maintenance sweepers (auto-cancel, lock-dead sweeper, auto-end overtime). */
export const QUEUE_MAINTENANCE = 'trip-maintenance';

/** Queue for one-shot delayed trip jobs (warning-end-rent, position-interval reset). */
export const QUEUE_TRIP_JOBS = 'trip-jobs';

/** Job names inside QUEUE_MAINTENANCE. */
export const JOB_AUTO_CANCEL_SWEEP = 'auto-cancel-sweep';
export const JOB_AUTO_END_OVERTIME_SWEEP = 'auto-end-overtime-sweep';

/** Job names inside QUEUE_TRIP_JOBS. */
/**
 * Ticket-flow redesign 2026-10-02 — deadline warning thay cho job
 * "minutesForOriginalPrice − 10" cũ: hai job nhắc trước deadline chuyến
 * (deadline = min(giờ đóng cửa trạm hôm nay, endTime vé pass) — fallback
 * startTime + minutesForOriginalPrice). jobId: warning-end-rent-15|5-{rentId}.
 */
export const JOB_WARNING_END_RENT_15 = 'warning-end-rent-15';
export const JOB_WARNING_END_RENT_5 = 'warning-end-rent-5';
export const JOB_POSITION_INTERVAL_RESET = 'position-interval-reset';
/** Task 2.3 — delayed job that releases a reservation hold when it expires. */
export const JOB_RESERVATION_EXPIRE = 'reservation-expire';

/** Job names inside QUEUE_MAINTENANCE. */
/**
 * Ticket-flow redesign 2026-10-02 — sweep phạt quá ngày: rent
 * ACTIVE/TEMPORARY đã qua deadline mà chưa bị phạt hôm nay (guard bill
 * OVERDAY_PENALTY theo rent + ngày) bị trừ OVERDAY_PENALTY_POINTS
 * (env, default 15000) và nhận FCM. KHÔNG tự kết thúc chuyến.
 */
export const JOB_OVERDAY_PENALTY_SWEEP = 'overday-penalty-sweep';
