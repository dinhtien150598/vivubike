import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  api,
  BLOCK_PRICE,
  closeDb,
  createBikeFixture,
  createUserFixture,
  errorText,
  getUserRow,
  isOk,
  query,
  unlockToPendingRent,
} from './helpers';

/**
 * Coupon (task 2.1): admin creates a 20% template targeted at the test
 * user, sends it, and the user's next BLOCK unlock redeems it — wallet
 * is charged 20% less, the coupon flips to USED, and a second attempt
 * with the same code is rejected.
 */
describe('coupon e2e', () => {
  let user: Awaited<ReturnType<typeof createUserFixture>>;
  let adminToken: string;
  let bike: Awaited<ReturnType<typeof createBikeFixture>>;
  let couponCode: string;

  afterAll(async () => {
    await closeDb();
  });

  beforeAll(async () => {
    const res = await api.post('/admin/auth/login', {
      username: 'admin',
      password: process.env.E2E_ADMIN_PASSWORD || 'admin123',
    });
    if (!isOk(res)) throw new Error(errorText(res));
    adminToken = res.body.data.token;
    expect(adminToken).toBeTruthy();

    user = await createUserFixture('CPN');
    bike = await createBikeFixture('CPN');
  });

  it('admin login + user/bike fixtures', async () => {
    expect(user.id).toBeGreaterThan(0);
    expect(bike.imei).toMatch(/^E2E/);
  });

  it('admin creates a 20% template for the user and sends it', async () => {
    const create = await api.post(
      '/admin/coupons',
      {
        title: `E2E coupon ${Date.now()}`,
        description: 'e2e fixture template',
        discount: 20,
        startTime: new Date(Date.now() - 5 * 60_000).toISOString(),
        endTime: new Date(Date.now() + 24 * 3600_000).toISOString(),
        applicable: 'USER',
        userIds: [user.id],
        status: 'ACTIVE',
      },
      adminToken,
    );
    if (!isOk(create)) throw new Error(errorText(create));
    const templateId = create.body.data.id;
    expect(templateId).toBeGreaterThan(0);
    expect(create.body.data.discount).toBe(20);

    const send = await api.post(
      '/admin/coupons/send',
      { id: templateId },
      adminToken,
    );
    if (!isOk(send)) throw new Error(errorText(send));
    const mine = send.body.data.find(
      (c: any) => c.code && c.title === create.body.data.title,
    );
    expect(mine).toBeTruthy();
    couponCode = mine.code;

    // exactly one NOT_USED coupon row for this user
    const rows = await query(
      'SELECT * FROM coupon WHERE code = $1 AND "userId" = $2 AND status = \'NOT_USED\'',
      [couponCode, user.id],
    );
    expect(rows.length).toBe(1);
    expect(rows[0].discount).toBe(20);
  });

  it('unlock with couponCode charges the discounted price', async () => {
    const unlock = await unlockToPendingRent(user.token, bike.bicycleId, {
      couponCode,
    });
    expect(unlock.status).toBe('PENDING_RENT');
    expect(unlock.discount).toBe(BLOCK_PRICE / 5); // 20% of the BLOCK price
    expect(unlock.couponCode).toBe(couponCode);

    // wallet: 500000 - 40000 (BLOCK price - 20%)
    expect(Number((await getUserRow(user.id)).points)).toBe(500_000 - 40_000);

    // coupon consumed atomically with the charge
    const couponRows = await query(
      'SELECT status FROM coupon WHERE code = $1 AND "userId" = $2',
      [couponCode, user.id],
    );
    expect(couponRows[0].status).toBe('USED');

    const bills = await query(
      'SELECT ticket_price, points FROM bill WHERE "rentId" = $1 AND action = \'PAY_RENT\'',
      [unlock.id],
    );
    expect(Number(bills[0].ticket_price)).toBe(40_000);

    // BLOCK TicketUser records what was actually paid
    const paid = await query(
      'SELECT "paidPrice" FROM ticket_user WHERE id = (SELECT "ticketId" FROM rent WHERE id = $1)',
      [unlock.id],
    );
    expect(Number(paid[0].paidPrice)).toBe(40_000);
  });

  it('the same coupon cannot be redeemed twice', async () => {
    // free the bike first (refund keeps the coupon USED — redemption is
    // never rolled back by a later cancel)
    const rent = await query(
      'SELECT id FROM rent WHERE "bicycleId" = $1 ORDER BY id DESC LIMIT 1',
      [bike.bicycleId],
    );
    const cancel = await api.post(
      `/rent/${rent[0].id}/cancel-pending-rent`,
      {},
      user.token,
    );
    expect(isOk(cancel)).toBe(true);

    const again = await api.post(
      '/bicycle/unlock',
      {
        bicycleId: bike.bicycleId,
        ticketType: 'BLOCK',
        lat: 21.02833,
        long: 105.85417,
        couponCode,
      },
      user.token,
    );
    expect(again.status).toBe(400);
    expect(errorText(again).length).toBeGreaterThan(0);

    // the rejected attempt must not charge or flip anything
    expect(Number((await getUserRow(user.id)).points)).toBe(500_000);
    expect((await getBicycleRowSafe()).status).toBe('LOCKED');
  });

  async function getBicycleRowSafe() {
    const rows = await query('SELECT status FROM bicycle WHERE id = $1', [
      bike.bicycleId,
    ]);
    return rows[0];
  }
});
