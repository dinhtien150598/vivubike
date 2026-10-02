import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  closeDb,
  createBikeFixture,
  createUserFixture,
  query,
  RENT_STATUS,
  sendTelemetry,
  telemetryUntil,
  unlockToPendingRent,
  waitFor,
} from './helpers';

/**
 * Roadmap 4.3 — tracking/log are monthly RANGE-partitioned tables
 * (composite PK id + createdAt/created_at, DEFAULT partition + monthly
 * partitions). SQL-heavy asserts straight against Postgres, driven by the
 * real telemetry flow:
 *   1. a live telemetry packet still lands BOTH a tracking row and a log
 *      row, physically routed into the current month's partition;
 *   2. the current-month partition exists for both tables in pg_inherits;
 *   3. the retention cron's delete SQL pattern removes rows older than the
 *      cutoff across partitions (fake 100d-old row into the DEFAULT
 *      partition, cron SQL by hand, row gone).
 */

/** Current UTC month as `YYYY_MM` (partition name suffix). */
function currentMonthSuffix(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}_${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

/**
 * The retention cron's batch delete (TaskService.removeTrackingOlderThanRet
 * ention) — victims matched on the full composite PK (id, "createdAt").
 * Kept literally in sync with src/modules/task/task.service.ts.
 */
const RETENTION_DELETE_SQL = `DELETE FROM "tracking" AS t
  USING (
    SELECT "id", "createdAt" FROM "tracking"
    WHERE "createdAt" < $1 LIMIT $2
  ) AS v
  WHERE t."id" = v."id" AND t."createdAt" = v."createdAt"
  RETURNING t."id"`;

describe('partitioned tracking/log (roadmap 4.3)', () => {
  let user: Awaited<ReturnType<typeof createUserFixture>>;
  let bike: Awaited<ReturnType<typeof createBikeFixture>>;

  beforeAll(async () => {
    user = await createUserFixture('PART');
    bike = await createBikeFixture('PART');
  });

  afterAll(async () => {
    await closeDb();
  });

  it('telemetry packet lands a fresh tracking row AND log row in the current-month partitions', async () => {
    // drive a real trip to ACTIVE so the tracking pipeline is live
    const unlock = await unlockToPendingRent(user.token, bike.bicycleId);
    await telemetryUntil(bike.imei, 'unlocked', unlock.id, RENT_STATUS.ACTIVE);

    // one more POSITION packet with lat/long -> log row (always) +
    // tracking row (saveTracking through the rent pipeline)
    await sendTelemetry(bike.imei, 'unlocked');
    expect((await sendTelemetry(bike.imei, 'unlocked')).status).toBe(201);

    // the tracking row goes through the RMQ write path — poll briefly
    const month = currentMonthSuffix();
    await waitFor(async () => {
      const rows = await query<{ n: number; partition: string }>(
        `SELECT count(*)::int AS n, min(t.tableoid::regclass::text) AS partition
           FROM tracking t
          WHERE t."createdAt" > now() - interval '1 minute'`,
      );
      return rows[0].n > 0 ? rows[0] : null;
    });

    const trackingFresh = await query<{
      n: number;
      partition: string;
    }>(
      `SELECT count(*)::int AS n, min(t.tableoid::regclass::text) AS partition
         FROM tracking t
        WHERE t."createdAt" > now() - interval '1 minute'`,
    );
    expect(trackingFresh[0].n).toBeGreaterThan(0);
    expect(trackingFresh[0].partition).toBe(`tracking_${month}`);

    // the log row is written synchronously in the webhook handler
    const logFresh = await query<{ n: number; partition: string }>(
      `SELECT count(*)::int AS n, min(l.tableoid::regclass::text) AS partition
         FROM log l
        WHERE l.created_at > now() - interval '1 minute'`,
    );
    expect(logFresh[0].n).toBeGreaterThan(0);
    expect(logFresh[0].partition).toBe(`log_${month}`);
  });

  it('current-month partition exists for both tables (pg_inherits), plus a DEFAULT partition', async () => {
    const month = currentMonthSuffix();
    const partitions = await query<{ parent: string; child: string }>(
      `SELECT p.relname AS parent, c.relname AS child
         FROM pg_inherits i
         JOIN pg_class p ON p.oid = i.inhparent
         JOIN pg_class c ON c.oid = i.inhrelid
        WHERE p.relname IN ('tracking', 'log')`,
    );

    for (const parent of ['tracking', 'log']) {
      const children = partitions
        .filter((r) => r.parent === parent)
        .map((r) => r.child);
      expect(children).toContain(`${parent}_${month}`);
      expect(children).toContain(`${parent}_default`);
    }
  });

  it('retention delete pattern removes a 100d-old row from the DEFAULT partition and keeps fresh rows', async () => {
    // fake ancient GPS point -> routes into tracking_default
    const inserted = await query<{ id: string; partition: string }>(
      `INSERT INTO tracking
         ("id", "lat", "long", "address", "battery", "kilomets",
          "calories", "minutes", "createdAt", "updatedAt", "rentId")
       VALUES (nextval('tracking_id_seq'), 10.1, 106.1, 'e2e-ancient',
               0, 0, 0, 0, now() - interval '100 days', now(), NULL)
       RETURNING "id", tableoid::regclass::text AS partition`,
    );
    const ancientId = inserted[0].id;
    expect(inserted[0].partition).toBe('tracking_default');

    // run the cron's SQL by hand: cutoff 90d, single batch
    const cutoff = new Date(Date.now() - 90 * 24 * 3600 * 1000);
    const deleted = await query<{ id: string }>(RETENTION_DELETE_SQL, [
      cutoff,
      5000,
    ]);
    expect(deleted.map((r) => r.id)).toContain(ancientId);

    // gone, and today's rows survive
    const remaining = await query<{ n: number }>(
      `SELECT count(*)::int AS n FROM tracking WHERE "id" = $1`,
      [ancientId],
    );
    expect(remaining[0].n).toBe(0);
    const fresh = await query<{ n: number }>(
      `SELECT count(*)::int AS n FROM tracking
        WHERE "createdAt" > now() - interval '1 hour'`,
    );
    expect(fresh[0].n).toBeGreaterThan(0);
  });
});
