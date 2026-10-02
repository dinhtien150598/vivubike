import Lock from './entities/lock.entity';

/**
 * All lock message command
 * @see [Commands](https://docs.google.com/spreadsheets/d/1Vmm7K6a0IWxXzbq4_JmMDa6FDUbkfrXi/edit#gid=1715640725)
 */
export enum LockCommand {
  /**
   * VERSION# => [VERSION]GB100_10_A1D_D23_R0_V09
   */
  VERSION = 'VERSION#',

  /**
   * PARAM# => IMEI:868120181212595; TIMER:7200;  SENSOR:10,5,60,20;TimeZone:E,8,0;
   */
  PARAM = 'PARAM#',

  /**
   * GPRSSET# => GPRS:ON; Currently use APN:cmmtm,,; Server:1,gpsdev.jimicloud.com,21105,0; URL:http://ditu.google.cn/maps?q=;
   */
  NETWORK_SETTING = 'GPRSSET#',

  /**
   * STATUS# => Battery:3.72V,NORMAL; GPRS:Link Up GSM Signal Level:Strong; GPS:OFF;   LOCK:ON; BT MAC:B4A8280577A9;
   */
  STATUS = 'STATUS#',

  /**
   * URL# => <03-14 14:04>http://ditu.google.cn/maps?q=N22.576822,E113.916420
   */
  URL = 'URL#',

  /**
   * APN, [apnname]# Close automatic APN and set by yourself.
   */
  SET_APN_NAME = 'APN, [apnname]#',

  /**
   * APN# => Currently use APN:cmmtm,,; APN Auto Set:ON; Check the current APN parameters.
   */
  SET_APN = 'APN#',

  /**
   * ASETAPN# => Check automatic APN status
   */
  CHECK_AUTO_APN_STATUS = 'ASETAPN#',

  /**
   * ASETAPN, [ON]# => Open automatic APN
   */
  OPEN_AUTO_APN = 'ASETAPN, [ON]#',

  /**
   * ASETAPN, [OFF]# => Close automatic APN
   */
  CLOSE_AUTO_APN = 'ASETAPN, [OFF]#',

  /**
   * RESET# => The device would reboot in 20S after receiving the command.
   */
  REBOOT = 'RESET#',

  /**
   * HBT# => Query current set T parameters.
   */
  CHECK_HEARTBEAT = 'HBT#',

  /**
   * HBT,T# => T=1～300 minutes，heartbeat packet upload interval，default：3 minutes
   */
  HEARTBEAT = 'HBT,T#',

  /**
   * GTIMER# => Query current set T parameters.
   */
  CHECK_GPS_DATA_SENDING = 'GTIMER#',

  /**
   * GTIMER,T# => T=3～300 minutes，GPS data upload interval，default：120 minutes
   */
  GPS_DATA_SENDING_INTERVAL = 'GTIMER,T#',

  /**
   * LJDW# => Immediate locating
   */
  IMMEDIATE_LOCATING = 'LJDW#',

  /**
   * GPSON# => GPS turned on and works for 5 minutes;
   */
  ON_GPS_DEFAULT = 'GPSON#',

  /**
   * GPSON,T# => T=5-300,unit: minute, GPS turned on and works for T minutes, default: 5 minutes
   */
  ON_GPS_CUSTOM = 'GPSON,T#',

  /**
   * GPSOFF# => Turn off GPS
   */
  OFF_GPS = 'GPSOFF#',

  /**
   * UNLOCK# => Unlock
   */
  UNLOCK = 'UNLOCK#',

  /**
   * SENALM,ON# => On vibration alarm
   */
  ON_VIBRATION_ALARM = 'SENALM,ON#',

  /**
   * SENALM,OFF# => Off vibration alarm
   */
  OFF_VIBRATION_ALARM = 'SENALM,OFF#',

  /**
   * BATALM# => Check the preset parameters of alarm.
   */
  LOW_BATTERY_ALARM = 'BATALM#',

  /**
   * BATALM,OFF# => Turn off low battery alarm
   */
  OFF_LOW_BATTERY_ALARM = 'BATALM,OFF#',

  /**
   * BATALM,A,M# => A=ON/OFF,  default：ON; M=0, way of alarming, 0: GPRS, default:0；
   */
  ON_LOW_BATTERY_ALARM = 'BATALM,A,M#',

  /**
   * SDFIND# => Query parameters of find bike by sound
   */
  CHECK_FIND_BIKE_BY_SOUND = 'SDFIND#',

  /**
   * SDFIND,M,A,B,C#
   * M=ON/OFF: turn on/off the function;
   * A: ring time during car search, Default: 3s, range: 1-300s;
   * B: ring time interval, Default: 15s,range: 1-300s;
   * C: ring times, default: 5 times, range: 1-20;
   */
  FIND_BIKE_BY_SOUND = 'SDFIND,M,A,B,C#',

  /**
   * YCALM,OFF# => Turn off alarm.
   */
  OFF_ABNORMAL_ALARM = 'YCALM,OFF#',

  /**
   * YCALM,ON,M# => ON=Turn on alarm; M=way of alarming, M=0  GPRS; Default: ON, alarming way：0
   */
  ON_ABNORMAL_ALARM = 'YCALM,ON,M#',

  /**
   * WHERE# => Current position!Lat:N22.577156,Lon:E113.916779,Course:190.05,Speed:0.65Km/h,DateTime:2018-08-08 13:52:43
   */
  POSITION = 'WHERE#',
}

/**
 * @return {number} Example: 20%
 */
export const BATTERY_READY_TO_USE = 20;

export enum LockReport {
  LOCK = 'lock_report',
  UNLOCKED = 'unlock_report',
  UNKNOW = 'unknow',
}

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

export enum LockState {
  LOCK = 'lock',
  UNLOCK = 'unlock',
}

export interface ILockStatus {
  attempCount: number;
  lock: Lock;
  sentReport?: boolean;
}

export interface ICheckLocationUserLock {
  lat: number;
  long: number;
  lockId: number;
  distance: number;
}

export enum GpsState {
  SUCCESS = 'Successful positioning',
  FAIL = 'Searching satellite',
}

export enum CommandLock {
  STATUS = 'status',
  LJDW = 'ljdw',
  GTIMER3 = 'gtimer,3',
  UNLOCK = 'unlock',
}

export enum ProtocolLock {
  HEARTBEAT = 'heartbeat', //=== thông tin khoá: pin + trạng thái khoá
  LOCATION = 'location', // khoá cũ
  RESPONSE = 'response', // khoa cũ
  SIGNIN = 'signin', // not use
  POSITION = 'position', //=== gps khoá
  UPDATE = 'update', // not use
  LOCK_STATUS = 'lock_status', //=== thông tin khoá: pin + trạng thái khoá
  UNLOCK = 'unlock', //=== khoá mở
  LOCK = 'lock', //=== khoá đóng
  BLUETOOTH = 'bluetooth', // not use
  SIM = 'sim', // not use
  VERSION = 'version', // not use,
  BEACON = 'beacon', // check khoá trong phạm vi trạm
}
