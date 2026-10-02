import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  api,
  BLOCK_PRICE,
  closeDb,
  createBikeFixture,
  createUserFixture,
  errorText,
  getBicycleRow,
  isOk,
  query,
  telemetryUntil,
  unlockToPendingRent,
  waitFor,
} from './helpers';

/**
 * Full trip lifecycle over the real stack: scan -> unlock (wallet
 * charged, rent PENDING_RENT while the lock vendor is unreachable) ->
 * telemetry unlock (rent ACTIVE) -> telemetry lock (TEMPORARY) -> end
 * (COMPLETED, bike back LOCKED) -> the same user can start trip #2.
 */
describe('trip flow e2e', () => {
  let user: Awaited<ReturnType<typeof createUserFixture>>;
  let bike: Awaited<ReturnType<typeof createBikeFixture>>;

  beforeAll(async () => {
    user = await createUserFixture('TRIP');
    bike = await createBikeFixture('TRIP');
  });

  afterAll(async () => {
    await closeDb();
  });

  it('fixtures: funded KYC user + LOCKED bike', async () => {
    expect(user.id).toBeGreaterThan(0);
    expect(bike.imei).toMatch(/^E2E/);

    const row = await getBicycleRow(bike.bicycleId);
    expect(row.status).toBe('LOCKED');
    expect(row.stationId).toBe(bike.stationId);
  });

  it('scan by QR code returns the LOCKED bicycle', async () => {
    const res = await api.get(`/bicycle/scan/${bike.code}`, user.token);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(bike.bicycleId);
    expect(res.body.data.status).toBe('LOCKED');
  });

  it('unlock charges the wallet and lands PENDING_RENT (vendor unreachable)', async () => {
    const unlock = await unlockToPendingRent(user.token, bike.bicycleId);
    expect(unlock.status).toBe('PENDING_RENT');
    expect(unlock.discount).toBe(0);
    expect(unlock.couponCode).toBeNull();

    // rent row + bicycle claim
    const rent = await query('SELECT * FROM rent WHERE id = $1', [unlock.id]);
    expect(rent[0].status).toBe('PENDING_RENT');
    expect(rent[0].userId).toBe(user.id);
    expect(rent[0].bicycleId).toBe(bike.bicycleId);
    const bikeRow = await getBicycleRow(bike.bicycleId);
    expect(bikeRow.status).toBe('PENDING_RENT');

    // wallet charged the full BLOCK price, PAY_RENT bill recorded
    const wallet = await query('SELECT points FROM "user" WHERE id = $1', [
      user.id,
    ]);
    expect(Number(wallet[0].points)).toBe(500_000 - BLOCK_PRICE);
    const bills = await query(
      'SELECT * FROM bill WHERE "rentId" = $1 AND action = \'PAY_RENT\'',
      [unlock.id],
    );
    expect(bills.length).toBe(1);
    expect(Number(bills[0].ticket_price)).toBe(BLOCK_PRICE);
  });

  it('telemetry unlock packet confirms the trip: rent ACTIVE, bike RENTAL', async () => {
    const rent = await query(
      'SELECT id FROM rent WHERE "bicycleId" = $1 AND status = \'PENDING_RENT\' ORDER BY id DESC LIMIT 1',
      [bike.bicycleId],
    );
    expect(rent.length).toBe(1);

    // vendor webhook -> RMQ -> consumer state machine (one re-send
    // allowed: packets are at-least-once)
    const confirmed = await telemetryUntil(
      bike.imei,
      'unlocked',
      rent[0].id,
      'ACTIVE',
    );
    expect(confirmed.unlock_success).toBe(true);
    expect(confirmed.unlocked_at).toBeTruthy();

    const bikeRow = await waitFor(async () => {
      const row = await getBicycleRow(bike.bicycleId);
      return row.status === 'RENTAL' ? row : null;
    });
    expect(bikeRow.status).toBe('RENTAL');
  });

  it('telemetry lock packet holds the trip: rent TEMPORARY, bike TEMPORARY', async () => {
    const rent = await query(
      'SELECT id FROM rent WHERE "bicycleId" = $1 AND status = \'ACTIVE\' ORDER BY id DESC LIMIT 1',
      [bike.bicycleId],
    );
    expect(rent.length).toBe(1);

    await telemetryUntil(bike.imei, 'locked', rent[0].id, 'TEMPORARY');
    const lockRow = await query('SELECT "isLocked" FROM lock WHERE id = $1', [
      bike.lockId,
    ]);
    expect(lockRow[0].isLocked).toBe(true);
  });

  it('end rent completes the trip and relocks the bike', async () => {
    const rent = await query(
      'SELECT id FROM rent WHERE "bicycleId" = $1 AND status = \'TEMPORARY\' ORDER BY id DESC LIMIT 1',
      [bike.bicycleId],
    );
    expect(rent.length).toBe(1);

    const res = await api.post(
      '/rent/end',
      {
        bicycleId: bike.bicycleId,
        location: { lat: 21.02833, long: 105.85417 },
        stationId: bike.stationId,
      },
      user.token,
    );
    if (!isOk(res)) throw new Error(errorText(res));
    expect(res.body.data.status).toBe('COMPLETED');

    const rentRow = await query('SELECT * FROM rent WHERE id = $1', [
      rent[0].id,
    ]);
    expect(rentRow[0].status).toBe('COMPLETED');
    expect(rentRow[0].paymentStatus).toBe('PAID');
    expect(Number(rentRow[0].totalRentMinutes)).toBeLessThan(50); // no overtime
    expect(Number(rentRow[0].points)).toBe(BLOCK_PRICE);

    const bikeRow = await getBicycleRow(bike.bicycleId);
    expect(bikeRow.status).toBe('LOCKED');

    // trip took < 50 min => overtime 0, bill total is the ticket price
    const bill = await query(
      'SELECT points, amount, "debtPoint" FROM bill WHERE "rentId" = $1 AND action = \'PAY_RENT\'',
      [rent[0].id],
    );
    expect(Number(bill[0].points)).toBe(BLOCK_PRICE);
    expect(Number(bill[0].amount)).toBe(0);
    expect(Number(bill[0].debtPoint)).toBe(0);
  });

  it('second trip reuses the BLOCK pass — one charge, two rents', async () => {
    const unlock = await unlockToPendingRent(user.token, bike.bicycleId);
    expect(unlock.status).toBe('PENDING_RENT');

    await telemetryUntil(bike.imei, 'unlocked', unlock.id, 'ACTIVE');
    await telemetryUntil(bike.imei, 'locked', unlock.id, 'TEMPORARY');

    const endRes = await api.post(
      '/rent/end',
      {
        bicycleId: bike.bicycleId,
        location: { lat: 21.02833, long: 105.85417 },
        stationId: bike.stationId,
      },
      user.token,
    );
    expect(isOk(endRes)).toBe(true);
    expect(endRes.body.data.status).toBe('COMPLETED');

    // Multi-ride pass (redesign 2026-10-02): chuyến #2 dùng lại pass
    // BLOCK được kích hoạt ở chuyến #1 — CHỊU MỘT lần trừ, lượt hai miễn phí.
    const wallet = await query('SELECT points FROM "user" WHERE id = $1', [
      user.id,
    ]);
    expect(Number(wallet[0].points)).toBe(500_000 - BLOCK_PRICE);

    const completedRents = await query(
      'SELECT id, "ticketId", points FROM rent WHERE "userId" = $1 AND status = \'COMPLETED\' ORDER BY id',
      [user.id],
    );
    expect(completedRents.length).toBe(2);
    // cả hai chuyến treo vào CÙNG một pass (unique trên rent.ticketId đã drop)
    expect(completedRents[1].ticketId).toBe(completedRents[0].ticketId);
    // chuyến pass: trong hạn miễn phí → 0 điểm
    expect(Number(completedRents[1].points)).toBe(0);

    const bill2 = await query(
      'SELECT ticket_price, points, amount FROM bill WHERE "rentId" = $1 AND action = \'PAY_RENT\'',
      [completedRents[1].id],
    );
    expect(Number(bill2[0].ticket_price)).toBe(0);
    expect(Number(bill2[0].points)).toBe(0);

    const completed = await query(
      'SELECT count(*)::int AS n FROM rent WHERE "userId" = $1 AND status = \'COMPLETED\'',
      [user.id],
    );
    expect(completed[0].n).toBe(2);
  });
});
