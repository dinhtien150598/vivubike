import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  api,
  closeDb,
  createBikeFixture,
  createUserFixture,
  isOk,
  MONTH_PRICE,
  query,
  telemetryUntil,
  unlockToPendingRent,
} from './helpers';

/**
 * Month pass (task 2.6): buying MONTH charges 300000 once and
 * activates a 30-day pass. Rides within the window are free (no
 * per-ride charge), rent rows reference the pass, and ending trips
 * leaves the pass window untouched so the pass stays reusable.
 */
describe('month pass e2e', () => {
  let user: Awaited<ReturnType<typeof createUserFixture>>;
  let passId: number;
  let passEndTime: Date;

  afterAll(async () => {
    await closeDb();
  });

  beforeAll(async () => {
    user = await createUserFixture('MONTH');
  });

  it('buying the month pass charges 300000 and activates it for 30 days', async () => {
    const res = await api.post(
      '/ticket/buy',
      { ticketType: 'MONTH', quantity: 1 },
      user.token,
    );
    expect(isOk(res)).toBe(true);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].status).toBe('USED');
    expect(res.body.data[0].startTime).toBeTruthy();
    passId = res.body.data[0].id;

    const row = await query('SELECT * FROM ticket_user WHERE id = $1', [
      passId,
    ]);
    expect(row[0].status).toBe('USED');
    passEndTime = new Date(row[0].endTime);
    const days = (passEndTime.getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29.9);
    expect(days).toBeLessThan(30.01);

    // wallet: 500000 - 300000, BUY_TICKET_MONTH bill
    const wallet = await query('SELECT points FROM "user" WHERE id = $1', [
      user.id,
    ]);
    expect(Number(wallet[0].points)).toBe(500_000 - MONTH_PRICE);
    const bills = await query(
      'SELECT amount FROM bill WHERE "userId" = $1 AND action = \'BUY_TICKET_MONTH\'',
      [user.id],
    );
    expect(bills.length).toBe(1);
    expect(Number(bills[0].amount)).toBe(-MONTH_PRICE);
  });

  it('unlock with MONTH is free and references the pass', async () => {
    const bike = await createBikeFixture('MONTH');
    const unlock = await unlockToPendingRent(user.token, bike.bicycleId, {
      ticketType: 'MONTH',
    });
    expect(unlock.status).toBe('PENDING_RENT');

    // no per-ride charge
    expect(
      Number(
        (await query('SELECT points FROM "user" WHERE id = $1', [user.id]))[0]
          .points,
      ),
    ).toBe(500_000 - MONTH_PRICE);

    // rent row carries the pass as its ticket
    const rent = await query('SELECT "ticketId" FROM rent WHERE id = $1', [
      unlock.id,
    ]);
    expect(rent[0].ticketId).toBe(passId);

    // the PAY_RENT bill is zero-priced inside the window
    const bill = await query(
      'SELECT ticket_price FROM bill WHERE "rentId" = $1 AND action = \'PAY_RENT\'',
      [unlock.id],
    );
    expect(Number(bill[0].ticket_price)).toBe(0);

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
  });

  it('ending the trip leaves the pass window intact', async () => {
    const row = await query(
      'SELECT status, "endTime" FROM ticket_user WHERE id = $1',
      [passId],
    );
    expect(row[0].status).toBe('USED');
    // endTime is still the purchase+30d expiry, not the trip end
    expect(new Date(row[0].endTime).getTime()).toBe(passEndTime.getTime());

    // wallet untouched by the completed ride
    expect(
      Number(
        (await query('SELECT points FROM "user" WHERE id = $1', [user.id]))[0]
          .points,
      ),
    ).toBe(500_000 - MONTH_PRICE);
  });
});
