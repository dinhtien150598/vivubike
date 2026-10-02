import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  api,
  BLOCK_PRICE,
  closeDb,
  createBikeFixture,
  createUserFixture,
  DAY_PRICE,
  FIXTURE_POINTS,
  getUserRow,
  isOk,
  query,
  STATION_COORDS,
  telemetryUntil,
  unlockToPendingRent,
} from './helpers';

/**
 * Multi-ride passes (ticket-flow redesign 2026-10-02): DAY và BLOCK
 * dùng lại cơ chế pass của vé tháng — quét mã → mở 1 xe → trả → mở xe
 * KHÁC đi tiếp trong cửa sổ hiệu lực, KHÔNG trừ thêm điểm per-ride.
 *  - DAY: cửa sổ đến cuối ngày hôm nay (23:59:59 giờ VN), kích hoạt
 *    ngay khi mua.
 *  - BLOCK: cửa sổ 4 GIỜ TÍNH TỪ UNLOCK ĐẦU TIÊN (mua trước thì vé nằm
 *    chưa kích hoạt; unlock đầu vừa kích hoạt vừa trừ tiền).
 * Chỉ có OT per-ride (>50 phút/chuyến) và phạt quá ngày là tính thêm.
 */
describe('multi-ride passes e2e', () => {
  afterAll(async () => {
    await closeDb();
  });

  /** END /rent/end body helper — same payload for every trip here. */
  async function endTrip(
    token: string,
    bicycleId: number,
    stationId: number,
  ): Promise<any> {
    const res = await api.post(
      '/rent/end',
      {
        bicycleId,
        location: { lat: STATION_COORDS.lat, long: STATION_COORDS.long },
        stationId,
      },
      token,
    );
    if (!isOk(res)) {
      throw new Error(
        `end rent failed: ${res.status} ${res.body && JSON.stringify(res.body)}`,
      );
    }
    return res.body.data;
  }

  describe('DAY pass — nhiều chuyến đến hết ngày', () => {
    let user: Awaited<ReturnType<typeof createUserFixture>>;
    let bike: Awaited<ReturnType<typeof createBikeFixture>>;
    let passId: number;
    let passEndTime: number;

    beforeAll(async () => {
      user = await createUserFixture('MR-DAY');
      bike = await createBikeFixture('MR-DAY');

      const res = await api.post(
        '/ticket/buy',
        { ticketType: 'DAY', quantity: 1 },
        user.token,
      );
      expect(isOk(res)).toBe(true);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].status).toBe('USED');
      passId = res.body.data[0].id;

      const row = (
        await query('SELECT * FROM ticket_user WHERE id = $1', [passId])
      )[0];
      expect(row.startTime).toBeTruthy();
      passEndTime = new Date(row.endTime).getTime();

      // endTime = 23:59:59 hôm nay giờ VN. Cùng quy ước neo với app:
      // (now + 7h) làm tròn xuống đầu ngày UTC, − 7h, + 1 ngày, − 1s.
      const vnShiftedNow = Date.now() + 7 * 3_600_000;
      const vnDayUtcStart = Math.floor(vnShiftedNow / 86_400_000) * 86_400_000;
      const endOfVnToday = vnDayUtcStart - 7 * 3_600_000 + 86_400_000 - 1_000;
      expect(passEndTime).toBe(endOfVnToday);

      // mua vé: đúng MỘT lần trừ DAY_PRICE, bill BUY_TICKET_DAY
      expect(Number((await getUserRow(user.id)).points)).toBe(
        FIXTURE_POINTS - DAY_PRICE,
      );
      const bills = await query(
        'SELECT amount FROM bill WHERE "userId" = $1 AND action = \'BUY_TICKET_DAY\'',
        [user.id],
      );
      expect(bills.length).toBe(1);
      expect(Number(bills[0].amount)).toBe(-DAY_PRICE);
    });

    it('chuyến 1 gắn vào pass, không trừ thêm điểm', async () => {
      const unlock = await unlockToPendingRent(user.token, bike.bicycleId, {
        ticketType: 'DAY',
      });
      expect(unlock.status).toBe('PENDING_RENT');

      const rent = await query('SELECT "ticketId" FROM rent WHERE id = $1', [
        unlock.id,
      ]);
      expect(rent[0].ticketId).toBe(passId);
      expect(Number((await getUserRow(user.id)).points)).toBe(
        FIXTURE_POINTS - DAY_PRICE,
      );

      await telemetryUntil(bike.imei, 'unlocked', unlock.id, 'ACTIVE');
      await telemetryUntil(bike.imei, 'locked', unlock.id, 'TEMPORARY');
      const end = await endTrip(user.token, bike.bicycleId, bike.stationId);
      expect(end.status).toBe('COMPLETED');

      // PAY_RENT của chuyến pass: ticket_price 0 (tiền vé nằm trên bill mua)
      const bill = await query(
        'SELECT ticket_price FROM bill WHERE "rentId" = $1 AND action = \'PAY_RENT\'',
        [unlock.id],
      );
      expect(Number(bill[0].ticket_price)).toBe(0);

      // end chuyến KHÔNG đụng vào cửa sổ pass
      const after = (
        await query('SELECT "endTime" FROM ticket_user WHERE id = $1', [passId])
      )[0];
      expect(new Date(after.endTime).getTime()).toBe(passEndTime);
    });

    it('chuyến 2 dùng LẠI cùng pass — 2 chuyến riêng biệt, 1 lần trừ', async () => {
      const unlock = await unlockToPendingRent(user.token, bike.bicycleId, {
        ticketType: 'DAY',
      });
      const rent = await query('SELECT "ticketId" FROM rent WHERE id = $1', [
        unlock.id,
      ]);
      // cùng pass — unique cũ trên rent.ticketId đã drop
      expect(rent[0].ticketId).toBe(passId);

      await telemetryUntil(bike.imei, 'unlocked', unlock.id, 'ACTIVE');
      await telemetryUntil(bike.imei, 'locked', unlock.id, 'TEMPORARY');
      const end = await endTrip(user.token, bike.bicycleId, bike.stationId);
      expect(end.status).toBe('COMPLETED');

      const wallet = Number((await getUserRow(user.id)).points);
      expect(wallet).toBe(FIXTURE_POINTS - DAY_PRICE);

      const completed = await query(
        'SELECT "ticketId" FROM rent WHERE "userId" = $1 AND status = \'COMPLETED\' ORDER BY id',
        [user.id],
      );
      expect(completed.length).toBe(2);
      expect(completed[0].ticketId).toBe(passId);
      expect(completed[1].ticketId).toBe(passId);

      // vẫn đúng 1 bill mua vé ngày
      const buyBills = await query(
        'SELECT count(*)::int AS n FROM bill WHERE "userId" = $1 AND action = \'BUY_TICKET_DAY\'',
        [user.id],
      );
      expect(buyBills[0].n).toBe(1);
    });

    it('DAY pass hết hạn (đêm qua) → unlock bị chặn, hướng dẫn mua vé', async () => {
      // backdate cửa sổ pass về hôm qua
      await query(
        'UPDATE ticket_user SET "endTime" = NOW() - interval \'1 day\' WHERE id = $1',
        [passId],
      );

      const res = await api.post(
        '/bicycle/unlock',
        {
          bicycleId: bike.bicycleId,
          ticketType: 'DAY',
          lat: STATION_COORDS.lat,
          long: STATION_COORDS.long,
        },
        user.token,
      );
      expect(res.status).toBe(400);
    });
  });

  describe('BLOCK pass — cửa sổ 4h tính từ unlock đầu tiên', () => {
    let user: Awaited<ReturnType<typeof createUserFixture>>;
    let bike: Awaited<ReturnType<typeof createBikeFixture>>;
    let passId: number;

    beforeAll(async () => {
      user = await createUserFixture('MR-BLK');
      bike = await createBikeFixture('MR-BLK');
    });

    it('mua vé BLOCK chưa kích hoạt và CHƯA trừ tiền', async () => {
      const res = await api.post(
        '/ticket/buy',
        { ticketType: 'BLOCK', quantity: 1 },
        user.token,
      );
      expect(isOk(res)).toBe(true);
      passId = res.body.data[0].id;
      expect(res.body.data[0].status).toBe('USED');

      const row = (
        await query('SELECT * FROM ticket_user WHERE id = $1', [passId])
      )[0];
      // vé nằm chờ: chưa có cửa sổ (startTime/endTime null)
      expect(row.startTime).toBeNull();
      expect(row.endTime).toBeNull();

      // không bill, không trừ điểm lúc mua
      expect(Number((await getUserRow(user.id)).points)).toBe(FIXTURE_POINTS);
      const bills = await query(
        'SELECT count(*)::int AS n FROM bill WHERE "userId" = $1',
        [user.id],
      );
      expect(bills[0].n).toBe(0);
    });

    it('unlock ĐẦU TIÊN kích hoạt vé: trừ tiền, cửa sổ +4h', async () => {
      const beforeUnlock = Date.now();
      const unlock = await unlockToPendingRent(user.token, bike.bicycleId);
      expect(unlock.status).toBe('PENDING_RENT');

      const row = (
        await query('SELECT * FROM ticket_user WHERE id = $1', [passId])
      )[0];
      expect(row.paidPrice).not.toBeNull();
      expect(Number(row.paidPrice)).toBe(BLOCK_PRICE);

      const startedAt = new Date(row.startTime).getTime();
      const endsAt = new Date(row.endTime).getTime();
      expect(startedAt).toBeGreaterThanOrEqual(beforeUnlock - 5_000);
      // cửa sổ 4h kể từ unlock đầu tiên
      expect(endsAt - startedAt).toBe(4 * 3_600_000);

      const rent = await query('SELECT "ticketId" FROM rent WHERE id = $1', [
        unlock.id,
      ]);
      expect(rent[0].ticketId).toBe(passId);

      // tiền trừ ĐÚNG lúc kích hoạt + bill BUY_TICKET_BLOCK
      expect(Number((await getUserRow(user.id)).points)).toBe(
        FIXTURE_POINTS - BLOCK_PRICE,
      );
      const bills = await query(
        'SELECT amount, ticket_price FROM bill WHERE "userId" = $1 AND action = \'BUY_TICKET_BLOCK\'',
        [user.id],
      );
      expect(bills.length).toBe(1);
      expect(Number(bills[0].amount)).toBe(BLOCK_PRICE);

      await telemetryUntil(bike.imei, 'unlocked', unlock.id, 'ACTIVE');
      await telemetryUntil(bike.imei, 'locked', unlock.id, 'TEMPORARY');
      const end = await endTrip(user.token, bike.bicycleId, bike.stationId);
      expect(end.status).toBe('COMPLETED');
    });

    it('unlock thứ 2 TRONG cửa sổ: cùng pass, không trừ thêm', async () => {
      const unlock = await unlockToPendingRent(user.token, bike.bicycleId);
      const rent = await query('SELECT "ticketId" FROM rent WHERE id = $1', [
        unlock.id,
      ]);
      expect(rent[0].ticketId).toBe(passId);
      expect(Number((await getUserRow(user.id)).points)).toBe(
        FIXTURE_POINTS - BLOCK_PRICE,
      );

      await telemetryUntil(bike.imei, 'unlocked', unlock.id, 'ACTIVE');
      await telemetryUntil(bike.imei, 'locked', unlock.id, 'TEMPORARY');
      const end = await endTrip(user.token, bike.bicycleId, bike.stationId);
      expect(end.status).toBe('COMPLETED');

      // vẫn đúng 1 bill kích hoạt
      const bills = await query(
        'SELECT count(*)::int AS n FROM bill WHERE "userId" = $1 AND action = \'BUY_TICKET_BLOCK\'',
        [user.id],
      );
      expect(bills[0].n).toBe(1);
    });

    it('hết cửa sổ 4h (backdate SQL) → unlock mới KÍCH HOẠT pass mới + trừ tiếp', async () => {
      // window tính từ unlock đầu — backdate cả startTime/endTime về 5h trước
      await query(
        'UPDATE ticket_user SET "startTime" = NOW() - interval \'5 hours\', "endTime" = NOW() - interval \'1 hour\' WHERE id = $1',
        [passId],
      );

      const unlock = await unlockToPendingRent(user.token, bike.bicycleId);
      const rent = await query('SELECT "ticketId" FROM rent WHERE id = $1', [
        unlock.id,
      ]);
      // pass MỚI (không phải pass cũ đã hết hạn)
      expect(rent[0].ticketId).not.toBe(passId);
      const newPassId = rent[0].ticketId as number;

      const row = (
        await query('SELECT * FROM ticket_user WHERE id = $1', [newPassId])
      )[0];
      expect(Number(row.paidPrice)).toBe(BLOCK_PRICE);
      expect(
        new Date(row.endTime).getTime() - new Date(row.startTime).getTime(),
      ).toBe(4 * 3_600_000);

      // lần kích hoạt thứ hai: trừ thêm BLOCK_PRICE
      expect(Number((await getUserRow(user.id)).points)).toBe(
        FIXTURE_POINTS - 2 * BLOCK_PRICE,
      );
      const bills = await query(
        'SELECT count(*)::int AS n FROM bill WHERE "userId" = $1 AND action = \'BUY_TICKET_BLOCK\'',
        [user.id],
      );
      expect(bills[0].n).toBe(2);
    });
  });
});
