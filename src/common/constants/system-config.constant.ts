export const SYSTEM_CONFIG = {
  minute_position_interval_scan_qr: 15,
  second_position_interval_scan_qr: 10,
  default_second_position_interval:
    +process.env.DEFAULT_SECOND_POSITION_INTERVAL || 0,
  second_position_interval_reting: 180,
  second_position_interval_locked: 300,
  minute_position_interval_endrent: 10,
  second_position_interval_endrent: 10,
  // for station distance zone
  block_distance_station: 500,
  block_distance_bicycle_in_station: 50,

  // for lock
  heartbeat_timer: 5,
  minute_ready_use_lock: 20,

  // rent
  block_distance_rent: 20,
  block_distance_bicycle_and_station: 20,

  // otp
  second_resend_otp_phone: 120,
  minute_block_resend_otp_phone: 30,
  count_wrong_otp: 5,

  // pending rent
  minute_cancel_pending_rent: 5,
};
