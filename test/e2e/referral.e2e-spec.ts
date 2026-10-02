import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  api,
  closeDb,
  completeTrip,
  createBikeFixture,
  createUserFixture,
  getUserRow,
  isOk,
  query,
  REFERRAL_REWARD_POINTS,
  uniqueSuffix,
  waitFor,
} from './helpers';

/**
 * Referral (roadmap 2.4): the referee applies the referrer's code (set
 * on the user row by registration in production, by SQL here). When the
 * referee's FIRST trip completes, the referrer is paid
 * +REFERRAL_REWARD_POINTS with a REFERRAL_REWARD bill — exactly once.
 */
describe('referral e2e', () => {
  // alphanumeric-only code: easy to type, survives the raw SQL lookup
  const code = uniqueSuffix('E2EREF')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase();
  let referrer: Awaited<ReturnType<typeof createUserFixture>>;
  let referee: Awaited<ReturnType<typeof createUserFixture>>;
  let bike: Awaited<ReturnType<typeof createBikeFixture>>;

  afterAll(async () => {
    await closeDb();
  });

  beforeAll(async () => {
    referrer = await createUserFixture('REF-A', { referralCode: code });
    referee = await createUserFixture('REF-B');
    bike = await createBikeFixture('REF');
  });

  it('fixtures: referrer with a code, fresh referee, bike for the referee', async () => {
    expect((await getUserRow(referrer.id)).referralCode).toBe(code);
  });

  it('referee applies the referrer code once', async () => {
    const res = await api.post('/referral/apply', { code }, referee.token);
    expect(isOk(res)).toBe(true);
    expect(res.body.data.referredById).toBe(referrer.id);

    expect((await getUserRow(referee.id)).referredById).toBe(referrer.id);

    // second apply is rejected (one shot)
    const again = await api.post('/referral/apply', { code }, referee.token);
    expect(again.status).toBe(400);
  });

  it('an unknown code is rejected', async () => {
    const bad = await api.post(
      '/referral/apply',
      { code: 'NOPE404' },
      referee.token,
    );
    expect(bad.status).toBe(400);
  });

  it("referee's first completed trip pays the referrer +50000 with a REFERRAL_REWARD bill", async () => {
    const { rentId } = await completeTrip(referee, bike);
    const rentRow = await query('SELECT status FROM rent WHERE id = $1', [
      rentId,
    ]);
    expect(rentRow[0].status).toBe('COMPLETED');

    // reward is written after the trip tx commits — poll for it
    const reward = await waitFor(async () => {
      const rows = await query(
        'SELECT * FROM bill WHERE action = \'REFERRAL_REWARD\' AND "userId" = $1 AND "rentId" = $2',
        [referrer.id, rentId],
      );
      return rows[0] ?? null;
    });
    expect(Number(reward.points)).toBe(REFERRAL_REWARD_POINTS);

    // paid exactly once: one bill, one credit
    const bills = await query(
      'SELECT count(*)::int AS n FROM bill WHERE action = \'REFERRAL_REWARD\' AND "userId" = $1',
      [referrer.id],
    );
    expect(bills[0].n).toBe(1);
    expect(Number((await getUserRow(referrer.id)).points)).toBe(
      500_000 + REFERRAL_REWARD_POINTS,
    );

    // a second completed trip must NOT pay again
    const bike2 = await createBikeFixture('REF');
    await completeTrip(referee, bike2);
    const after = await query(
      'SELECT count(*)::int AS n FROM bill WHERE action = \'REFERRAL_REWARD\' AND "userId" = $1',
      [referrer.id],
    );
    expect(after[0].n).toBe(1);
    expect(Number((await getUserRow(referrer.id)).points)).toBe(
      500_000 + REFERRAL_REWARD_POINTS,
    );
  });
});
