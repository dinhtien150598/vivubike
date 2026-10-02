import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  api,
  closeDb,
  createBikeFixture,
  createUserFixture,
  errorText,
  getBicycleRow,
  getUserRow,
  isOk,
  query,
  unlockToPendingRent,
} from './helpers';

/**
 * Reservation (task 2.3): a LOCKED bike can be held for 10 minutes.
 * Nobody else can unlock it while the hold is ACTIVE; the holder's own
 * unlock converts the hold and rents normally; cancel paths restore
 * LOCKED.
 */
describe('reservation e2e', () => {
  let holder: Awaited<ReturnType<typeof createUserFixture>>;
  let other: Awaited<ReturnType<typeof createUserFixture>>;
  let bike: Awaited<ReturnType<typeof createBikeFixture>>;
  let spareBike: Awaited<ReturnType<typeof createBikeFixture>>;

  afterAll(async () => {
    await closeDb();
  });

  beforeAll(async () => {
    holder = await createUserFixture('RESV-A');
    other = await createUserFixture('RESV-B');
    bike = await createBikeFixture('RESV-1');
    spareBike = await createBikeFixture('RESV-2');
  });

  it('reserve puts the bicycle in RESERVED with an ACTIVE hold', async () => {
    const res = await api.post(
      '/bicycle/reserve',
      { bicycleId: bike.bicycleId },
      holder.token,
    );
    if (!isOk(res)) throw new Error(errorText(res));
    expect(res.body.data.status).toBe('ACTIVE');
    expect(res.body.data.bicycleId).toBe(bike.bicycleId);
    expect(res.body.data.userId).toBe(holder.id);
    expect(new Date(res.body.data.expiresAt).getTime()).toBeGreaterThan(
      Date.now(),
    );

    expect((await getBicycleRow(bike.bicycleId)).status).toBe('RESERVED');
  });

  it('a different user cannot unlock a reserved bicycle', async () => {
    const res = await api.post(
      '/bicycle/unlock',
      {
        bicycleId: bike.bicycleId,
        ticketType: 'BLOCK',
        lat: 21.02833,
        long: 105.85417,
      },
      other.token,
    );
    expect(res.status).toBe(400);
    expect(errorText(res).length).toBeGreaterThan(0);

    // untouched by the rejected attempt
    expect((await getBicycleRow(bike.bicycleId)).status).toBe('RESERVED');
    expect(
      await query('SELECT id FROM rent WHERE "userId" = $1', [other.id]),
    ).toHaveLength(0);
  });

  it('the holder unlock converts the hold and rents the bike', async () => {
    const unlock = await unlockToPendingRent(holder.token, bike.bicycleId);
    expect(unlock.status).toBe('PENDING_RENT');

    const holds = await query(
      'SELECT status FROM reservation WHERE "bicycleId" = $1 ORDER BY id DESC LIMIT 1',
      [bike.bicycleId],
    );
    expect(holds[0].status).toBe('CONVERTED');

    // rent stays PENDING_RENT here — the next test cancels it (cancel
    // is only allowed before the lock-open telemetry confirms)
  });

  it('holder cancel-pending-rent refunds and restores LOCKED', async () => {
    const rent = await query(
      'SELECT id FROM rent WHERE "bicycleId" = $1 ORDER BY id DESC LIMIT 1',
      [bike.bicycleId],
    );
    expect(rent.length).toBe(1);

    const res = await api.post(
      `/rent/${rent[0].id}/cancel-pending-rent`,
      {},
      holder.token,
    );
    expect(isOk(res)).toBe(true);

    expect((await getBicycleRow(bike.bicycleId)).status).toBe('LOCKED');
    const rentRow = await query('SELECT status FROM rent WHERE id = $1', [
      rent[0].id,
    ]);
    expect(rentRow[0].status).toBe('CANCELLED');

    // refund: back to the fixture balance, CANCEL_PENDING_RENT bill written
    expect(Number((await getUserRow(holder.id)).points)).toBe(500_000);
    const refunds = await query(
      'SELECT id FROM bill WHERE "rentId" = $1 AND action = \'CANCEL_PENDING_RENT\'',
      [rent[0].id],
    );
    expect(refunds.length).toBe(1);
  });

  it('cancelling the reservation itself releases the bike back to LOCKED', async () => {
    const res = await api.post(
      '/bicycle/reserve',
      { bicycleId: spareBike.bicycleId },
      holder.token,
    );
    expect(isOk(res)).toBe(true);
    const reservationId = res.body.data.id;
    expect((await getBicycleRow(spareBike.bicycleId)).status).toBe('RESERVED');

    const cancel = await api.post(
      `/bicycle/reserve/${reservationId}/cancel`,
      {},
      holder.token,
    );
    expect(isOk(cancel)).toBe(true);
    expect(cancel.body.data.status).toBe('CANCELLED');
    expect((await getBicycleRow(spareBike.bicycleId)).status).toBe('LOCKED');
  });
});
