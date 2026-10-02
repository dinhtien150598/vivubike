import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Roadmap 3.5 — indexes the retention batch-delete and the sweeper
 * queries need:
 *
 * - idx_tracking_createdAt: the hourly Tracking retention cron
 *   (TaskService.removeTrackingOlderThanRetention) scans
 *   `"createdAt" < cutoff` in batches of 5000 — without the index every
 *   batch degrades to a sequential scan as the table grows to millions
 *   of GPS points.
 * - idx_rent_status_startTime: TripMaintenanceService sweepers filter
 *   rent by status + startTime (auto-cancel: status = PENDING_RENT AND
 *   startTime <= overdueBefore; auto-end-overtime: status IN (ACTIVE,
 *   TEMPORARY) AND NOW() - startTime > ticket window).
 *
 * Plain CREATE INDEX (not CONCURRENTLY — that cannot run inside the
 * migration transaction) is fine at current data sizes; hand-written
 * because entity-decorated indexes would show up in
 * `migration:generate` diffs, these are pure lookup helpers.
 */
export class SweepIndexes1790947984974 implements MigrationInterface {
  name = 'SweepIndexes1790947984974';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_tracking_createdAt" ON "tracking" ("createdAt")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_rent_status_startTime" ON "rent" ("status", "startTime")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_rent_status_startTime"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_tracking_createdAt"`);
  }
}
