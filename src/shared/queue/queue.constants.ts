/** Queue for the periodic trip maintenance sweepers (auto-cancel, lock-dead sweeper, auto-end overtime). */
export const QUEUE_MAINTENANCE = 'trip-maintenance';

/** Queue for one-shot delayed trip jobs (warning-end-rent, position-interval reset). */
export const QUEUE_TRIP_JOBS = 'trip-jobs';

/** Job names inside QUEUE_MAINTENANCE. */
export const JOB_AUTO_CANCEL_SWEEP = 'auto-cancel-sweep';
export const JOB_AUTO_END_OVERTIME_SWEEP = 'auto-end-overtime-sweep';

/** Job names inside QUEUE_TRIP_JOBS. */
export const JOB_WARNING_END_RENT = 'warning-end-rent';
export const JOB_POSITION_INTERVAL_RESET = 'position-interval-reset';
/** Task 2.3 — delayed job that releases a reservation hold when it expires. */
export const JOB_RESERVATION_EXPIRE = 'reservation-expire';
