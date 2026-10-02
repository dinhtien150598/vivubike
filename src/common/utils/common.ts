import { randomInt } from 'crypto';
import { BatteryPercent } from '@modules/lock/lock.constant';
import { delay, inRange, toLower, toNumber, toUpper, trim } from 'lodash';

/**
 * Remove special characters and numbers
 * @param word string has contained special characters
 * @param type - "upper" | "lower" | "inherit", default is "inherit"
 * @return new string not contained special characters
 */
export const removeSpecialCharacters = (
  word: string,
  type: 'upper' | 'lower' | 'inherit' = 'inherit',
): string => {
  const nWord: string = word.replace(/[^A-Za-z]+/g, '');

  if (type === 'lower') {
    return toLower(nWord);
  }

  if (type === 'upper') {
    return toUpper(nWord);
  }

  return nWord;
};

/**
 * Remove Vietnamese characters
 * @param text string has contained vietnamese characters
 * @return new string has been removed vietnamese characters
 */
export const removeAccents = (text: string): string => {
  let nText: string = trim(text);

  const from =
    'àáãảạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệđùúủũụưừứửữựòóỏõọôồốổỗộơờớởỡợìíỉĩịäëïîöüûñçýỳỹỵỷ';
  const to =
    'aaaaaaaaaaaaaaaaaeeeeeeeeeeeduuuuuuuuuuuoooooooooooooooooiiiiiaeiiouuncyyyyy';

  for (let i = 0, l = from.length; i < l; i++) {
    nText = nText.replace(RegExp(from[i], 'gi'), to[i]);
  }

  nText = toLower(nText);

  return nText;
};

/**
 * @param phone 0917123123 | 84917123123
 * @return {string} 0917123123
 */
export const convertPhone = (phone: string): string => {
  const nPhone = phone.replace('+', '');
  const firstCharacter: string = nPhone.slice(0, 2);

  let phoneNumber: string;

  if (firstCharacter === '84') {
    const cutNumber: string = nPhone.slice(2, 11);
    const vnCode = '0';

    phoneNumber = vnCode.concat(cutNumber);

    return phoneNumber;
  }

  return nPhone.slice(0, 4) + nPhone.slice(4, 7) + nPhone.slice(7);
};

/**
 * @param phone 84917123123
 * @return {string} 0917123123
 */
export function prefixZeroPhoneVN(phone: string): string {
  return phone.replace(/^\+84|^84/, '0') || phone;
}

/**
 * Get battery from voltage
 * @param voltage
 * @return {number} battery percentage
 */
export const getBattery = (voltage: number): number => {
  let battery = 0;

  for (const key in BatteryPercent) {
    const value: number[] = BatteryPercent[key];
    const [start, end] = value;

    const keyToNumber: number = toNumber(key);

    if (start === voltage) {
      battery = keyToNumber;
      break;
    }

    if (end === voltage) {
      battery = keyToNumber;
      break;
    }

    const isInRange = inRange(voltage, end, start);

    if (isInRange) {
      battery = keyToNumber;
      break;
    }
  }

  return battery;
};

export const parseLatLngLocation = (
  lat: number,
  long: number,
): { lat: number; long: number } => {
  const nLat: number = Math.floor(lat * 100000000) / 100000000;
  const nLong: number = Math.floor(long * 100000000) / 100000000;

  return {
    lat: nLat,
    long: nLong,
  };
};

interface Coordinate {
  lat: number;
  long: number;
}

// Converts numeric degrees to radians
const toRad = (value: number): number => (value * Math.PI) / 180;

export const getDistance = (start: Coordinate, end: Coordinate): number => {
  const R = 6371000; // m
  const dLat: number = toRad(end.lat - start.lat);
  const dLon: number = toRad(end.long - start.long);
  const lat1: number = toRad(start.lat);
  const lat2: number = toRad(end.lat);

  const a: number =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);

  const c: number = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  const distance: number = +(R * c).toFixed(1);

  return distance;
};

export const averageGeolocation = (coords: { lat: number; long: number }[]) => {
  if (coords.length === 1) {
    return coords[0];
  }

  let x = 0.0;
  let y = 0.0;
  let z = 0.0;

  for (const coord of coords) {
    const lat = (coord.lat * Math.PI) / 180;
    const long = (coord.long * Math.PI) / 180;

    x += Math.cos(lat) * Math.cos(long);
    y += Math.cos(lat) * Math.sin(long);
    z += Math.sin(lat);
  }

  const total = coords.length;

  x = x / total;
  y = y / total;
  z = z / total;

  const centralLong = Math.atan2(y, x);
  const centralSquareRoot = Math.sqrt(x * x + y * y);
  const centralLat = Math.atan2(z, centralSquareRoot);

  return {
    lat: (centralLat * 180) / Math.PI,
    long: (centralLong * 180) / Math.PI,
  };
};

// promise
export const promiseDelay5s = () =>
  new Promise((resolve) =>
    delay(() => {
      resolve(undefined);
    }, 5000),
  );

export const promiseDelay2s = () =>
  new Promise((resolve) =>
    delay(() => {
      resolve(undefined);
    }, 2000),
  );

export const promiseDelay1s = () =>
  new Promise((resolve) =>
    delay(() => {
      resolve(undefined);
    }, 1000),
  );

export const promiseDelay200ms = () =>
  new Promise((resolve) =>
    delay(() => {
      resolve(undefined);
    }, 200),
  );

export const promiseDelay100ms = () =>
  new Promise((resolve) =>
    delay(() => {
      resolve(undefined);
    }, 100),
  );

export const BIKE_DATABASE = 'BIKE_DATABASE';

export function generateRandomNumber(length: number): string {
  // CSPRNG — OTP codes must not come from Math.random().
  let randomNumber = '';
  for (let i = 0; i < length; i++) {
    randomNumber += String(randomInt(0, 10));
  }
  return randomNumber;
}
