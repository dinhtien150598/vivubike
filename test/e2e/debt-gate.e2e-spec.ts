import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  api,
  closeDb,
  createBikeFixture,
  createUserFixture,
  errorText,
  getBicycleRow,
  getUserRow,
  query,
  telemetryUntil,
  unlockToPendingRent,
} from './helpers';

/**
 * Debt gate (product rule 3.8): a user with a negative balance cannot
 * unlock. GET /user/debt reports the amount; unlock is rejected with
 * the debt figure in the message; after a top-up the same user unlocks
 * normally.
 */
describe('debt gate e2e', () => {
  let user: Awaited<ReturnType<typeof createUserFixture>>;
  let bike: Awaited<ReturnType<typeof createBikeFixture>>;

  beforeAll(async () => {
    user = await createUserFixture('DEBT');
    bike = await createBikeFixture('DEBT');
    await query('UPDATE "user" SET points = -30000 WHERE id = $1', [user.id]);
  });

  afterAll(async () => {
    await closeDb();
  });

  it('fixtures: user pushed to -30000 points + LOCKED bike', async () => {
    expect(Number((await getUserRow(user.id)).points)).toBe(-30_000);
    expect((await getBicycleRow(bike.bicycleId)).status).toBe('LOCKED');
  });

  it('GET /user/debt reports the debt and canRent=false', async () => {
    const res = await api.get('/user/debt', user.token);
    expect(res.status).toBe(200);
    expect(res.body.data.debt).toBe(30_000);
    expect(res.body.data.canRent).toBe(false);
  });

  it('unlock is rejected with a 400 naming the debt amount', async () => {
    const res = await api.post(
      '/bicycle/unlock',
      {
        bicycleId: bike.bicycleId,
        ticketType: 'BLOCK',
        lat: 21.02833,
        long: 105.85417,
      },
      user.token,
    );
    expect(res.status).toBe(400);
    const message = errorText(res);
    // en i18n: "Your debt point: 30000" (the recharge suggestion is
    // 50000 = 20000 min + 30000 debt — both appear in the message)
    expect(message).toContain('30000');

    // nothing moved: bike still LOCKED, no rent, wallet untouched
    expect((await getBicycleRow(bike.bicycleId)).status).toBe('LOCKED');
    const rents = await query('SELECT id FROM rent WHERE "userId" = $1', [
      user.id,
    ]);
    expect(rents.length).toBe(0);
  });

  it('after a top-up the same user unlocks into PENDING_RENT', async () => {
    await query('UPDATE "user" SET points = points + 100000 WHERE id = $1', [
      user.id,
    ]);
    const balance = Number((await getUserRow(user.id)).points);
    expect(balance).toBe(70_000);

    const unlock = await unlockToPendingRent(user.token, bike.bicycleId);
    expect(unlock.status).toBe('PENDING_RENT');

    // wallet 70000 - 50000 BLOCK price
    expect(Number((await getUserRow(user.id)).points)).toBe(20_000);

    // and the trip confirms over telemetry like any other
    const rent = await telemetryUntil(
      bike.imei,
      'unlocked',
      unlock.id,
      'ACTIVE',
    );
    expect(rent.userId).toBe(user.id);
  });
});
