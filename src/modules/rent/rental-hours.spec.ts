import { describe, expect, it } from 'vitest';
import { isWithinRentalHours } from './rent.constant';

/**
 * Product rule (ticket-flow redesign 2026-10-02) — gate giờ thuê MỚI:
 * unlock chỉ trong khung 0:00 → 22:00 giờ VN. Chuyến đang đi qua khung
 * KHÔNG bị ép end (gate chỉ chặn startRent). Helper là hàm thuần nên
 * mọi case giờ đều test được bất kể thời điểm chạy test.
 */
describe('isWithinRentalHours', () => {
  it('allows the whole morning and evening before the closing hour', () => {
    expect(isWithinRentalHours(0, 22)).toBe(true);
    expect(isWithinRentalHours(7, 22)).toBe(true);
    expect(isWithinRentalHours(21, 22)).toBe(true);
  });

  it('blocks the closing hour and the hours after it', () => {
    // 22:00:00 trở đi nằm ngoài khung (cửa sổ đóng exclusive tại endHour)
    expect(isWithinRentalHours(22, 22)).toBe(false);
    expect(isWithinRentalHours(23, 22)).toBe(false);
  });

  it('handles an overnight-spanning short window (0h→2h)', () => {
    // endHour nhỏ hơn các giờ đêm: cửa sổ 0:00→2:00 chỉ cho 0..1
    expect(isWithinRentalHours(0, 2)).toBe(true);
    expect(isWithinRentalHours(1, 2)).toBe(true);
    expect(isWithinRentalHours(2, 2)).toBe(false);
    expect(isWithinRentalHours(23, 2)).toBe(false);
  });

  it('treats endHour 0/24 as open all day', () => {
    expect(isWithinRentalHours(0, 24)).toBe(true);
    expect(isWithinRentalHours(12, 24)).toBe(true);
    expect(isWithinRentalHours(23, 24)).toBe(true);
    expect(isWithinRentalHours(0, 0)).toBe(true);
    expect(isWithinRentalHours(23, 0)).toBe(true);
  });

  it('normalizes out-of-range inputs instead of throwing', () => {
    // giờ âm / >= 24 wrap về 0..23 (dữ liệu lỗi không được làm crash gate)
    expect(isWithinRentalHours(24, 22)).toBe(true); // 24 → 0
    expect(isWithinRentalHours(25, 22)).toBe(true); // 25 → 1
    expect(isWithinRentalHours(46, 22)).toBe(false); // 46 → 22
    expect(isWithinRentalHours(-1, 22)).toBe(false); // -1 → 23
    expect(isWithinRentalHours(-2, 22)).toBe(false); // -2 → 22 (giờ đóng)
    expect(isWithinRentalHours(-24, 22)).toBe(true); // -24 → 0
  });
});
