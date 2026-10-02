import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  closeDb,
  createUserFixture,
  enqueueTripJob,
  getUserRow,
  FIXTURE_POINTS,
  OVERDAY_PENALTY_POINTS,
  query,
  waitFor,
} from './helpers';

/**
 * Overday penalty (ticket-flow redesign 2026-10-02): một rent
 * ACTIVE/TEMPORARY đã qua deadline (qua ngày chưa trả xe) bị sweeper
 * trừ +15.000 điểm phạt (bill OVERDAY_PENALTY điểm ÂM, ví có thể âm →
 * nợ) và KHÔNG bị tự động kết thúc. Exactly-once theo (rent, ngày).
 *
 * Fixture dựng thẳng bằng SQL (không qua unlock — rent phải ACTIVE với
 * startTime đã backdate 2 ngày, vượt mọi gate IoT). bicycleId để NULL
 * một cách chủ ý: sweepOvertime (mỗi 5') gọi systemEndOvertime nhưng
 * luôn skip do không tìm được trạm gần vị trí khóa (0,0) — rent phải
 * sống sót đến khi spec enqueue sweep phạt thủ công.
 */
describe('overday penalty e2e', () => {
  let user: Awaited<ReturnType<typeof createUserFixture>>;
  let rentId: number;
  let walletBefore: number;

  beforeAll(async () => {
    user = await createUserFixture('PENALTY');
    walletBefore = Number((await getUserRow(user.id)).points);
    expect(walletBefore).toBe(FIXTURE_POINTS);

    // DAY pass hết hạn từ hôm qua → deadline của rent = hôm qua
    const ticket = (
      await query(
        "SELECT id FROM ticket WHERE type = 'DAY' ORDER BY id LIMIT 1",
      )
    )[0];
    const pass = await query(
      `INSERT INTO ticket_user (status, "startTime", "endTime", "userId", "ticketId")
       VALUES ('USED', NOW() - interval '2 days', NOW() - interval '1 day', $1, $2)
       RETURNING id`,
      [user.id, ticket.id],
    );
    const passId = pass[0].id as number;

    const station = (
      await query('SELECT id FROM station ORDER BY id LIMIT 1')
    )[0];
    const rent = await query(
      `INSERT INTO rent (points, "userId", "stationStartId", "ticketId", "paymentStatus", status, "startTime", "totalRentMinutes")
       VALUES (0, $1, $2, $3, 'UNPAID', 'ACTIVE', NOW() - interval '2 days', 0)
       RETURNING id`,
      [user.id, station.id, passId],
    );
    rentId = rent[0].id as number;
  });

  afterAll(async () => {
    await closeDb();
  });

  it('sweeper thủ công tính đúng một bill OVERDAY_PENALTY -15000', async () => {
    await enqueueTripJob('overday-penalty-sweep');

    const bill = await waitFor(async () => {
      const rows = await query(
        'SELECT * FROM bill WHERE "rentId" = $1 AND action = \'OVERDAY_PENALTY\'',
        [rentId],
      );
      return rows.length ? rows[0] : null;
    });
    expect(Number(bill.points)).toBe(-OVERDAY_PENALTY_POINTS);
    expect(Number(bill.amount)).toBe(-OVERDAY_PENALTY_POINTS);
    expect(bill.userId).toBe(user.id);

    // ví bị trừ đúng 15.000 — user có thể âm (nợ) nhưng đây vẫn dương
    const after = Number((await getUserRow(user.id)).points);
    expect(after).toBe(walletBefore - OVERDAY_PENALTY_POINTS);

    // rent vẫn ACTIVE — sweep phạt KHÔNG tự kết thúc chuyến
    const rent = (
      await query('SELECT status FROM rent WHERE id = $1', [rentId])
    )[0];
    expect(rent.status).toBe('ACTIVE');
  });

  it('chạy sweep lần nữa trong cùng ngày: KHÔNG phát sinh bill thứ hai', async () => {
    await enqueueTripJob('overday-penalty-sweep');
    // đợi worker nhặt job thứ hai (nó phải rơi vào guard already-today)
    await new Promise((r) => setTimeout(r, 3_000));

    const bills = await query(
      'SELECT count(*)::int AS n FROM bill WHERE "rentId" = $1 AND action = \'OVERDAY_PENALTY\'',
      [rentId],
    );
    expect(bills[0].n).toBe(1);

    const after = Number((await getUserRow(user.id)).points);
    expect(after).toBe(walletBefore - OVERDAY_PENALTY_POINTS);
  });
});
