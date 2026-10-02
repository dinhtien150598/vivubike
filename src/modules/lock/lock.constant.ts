/**
 * @return {number} Example: 20%
 */
export const BATTERY_READY_TO_USE = 20;

export const BatteryPercent = {
  100: [100, 4.12],
  95: [4.11, 4.09],
  90: [4.08, 4.05],
  85: [4.04, 4.02],
  80: [4.01, 3.99],
  75: [3.98, 3.96],
  70: [3.95, 3.93],
  65: [3.92, 3.89],
  60: [3.88, 3.86],
  55: [3.85, 3.83],
  50: [3.82, 3.8],
  45: [3.79, 3.77],
  40: [3.76, 3.73],
  35: [3.72, 3.7],
  30: [3.69, 3.67],
  25: [3.66, 3.64],
  20: [3.63, 3.61],
  15: [3.6, 3.57],
  10: [3.56, 3.54],
  5: [3.53, 3.51],
  0: [3.5, 0],
};

export enum ProtocolLock {
  HEARTBEAT = 'heartbeat', //=== thông tin khoá: pin + trạng thái khoá
  LOCATION = 'location', // khoá cũ
  POSITION = 'position', //=== gps khoá
  LOCK_STATUS = 'lock_status', //=== thông tin khoá: pin + trạng thái khoá
  UNLOCK = 'unlock', //=== khoá mở
  LOCK = 'lock', //=== khoá đóng
  BEACON = 'beacon', // check khoá trong phạm vi trạm
}
