import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Roadmap 4.3 — native RANGE partitioning of the two append-only telemetry
 * tables, monthly:
 *
 *   tracking  PARTITION BY RANGE ("createdAt")
 *   log       PARTITION BY RANGE ("created_at")
 *
 * Postgres requires the partition key inside every unique/PK constraint, so
 * both tables drop their SERIAL single-column PK and adopt a composite one:
 *
 *   PRIMARY KEY (id, createdAt)          — tracking
 *   PRIMARY KEY (id, created_at)         — log
 *
 * - id stays DB-generated: the SERIAL sequences (tracking_id_seq /
 *   log_id_seq) are detached from the old heaps (OWNED BY NONE) so dropping
 *   them cannot cascade-drop the sequences, re-seeded past MAX(id), and
 *   reused as DEFAULT nextval(...) on the new parents. TypeORM detects a
 *   `nextval('<table>_<column>_seq')` default as an increment-generated
 *   column, so it keeps omitting id from INSERTs exactly as before.
 * - createdAt/created_at becomes a plain PK column with DEFAULT now();
 *   TypeORM renders the DEFAULT keyword for undefined values on INSERT.
 * - Partitions: DEFAULT + the current month and the next two months
 *   (computed in UTC at migration time).
 * - Indexes are created at parent level (partitions inherit them, and
 *   future partitions get them automatically): tracking (createdAt),
 *   (rentId); log (IMEI), (protocol), (created_at).
 * - The tracking.rentId FK is re-created with its original generated name
 *   so the CI drift probe (migration:generate) stays "No changes".
 */
export class PartitionTrackingLogByMonth1790961000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // ---- guards: the new composite PKs cannot hold NULL timestamps ----
    const trackingNulls: { n: number }[] = await queryRunner.query(
      `SELECT count(*)::int AS n FROM "tracking" WHERE "createdAt" IS NULL`,
    );
    if (trackingNulls[0].n > 0) {
      throw new Error(
        `tracking has ${trackingNulls[0].n} rows with NULL "createdAt" — backfill before partitioning`,
      );
    }
    const logNulls: { n: number }[] = await queryRunner.query(
      `SELECT count(*)::int AS n FROM "log" WHERE "created_at" IS NULL`,
    );
    if (logNulls[0].n > 0) {
      throw new Error(
        `log has ${logNulls[0].n} rows with NULL "created_at" — backfill before partitioning`,
      );
    }

    // ---- detach the SERIAL sequences so DROP TABLE <old> below cannot
    //      cascade-drop them, and seed both past the current MAX(id) ----
    await queryRunner.query(
      `ALTER SEQUENCE IF EXISTS "tracking_id_seq" OWNED BY NONE`,
    );
    await queryRunner.query(
      `ALTER SEQUENCE IF EXISTS "log_id_seq" OWNED BY NONE`,
    );
    await queryRunner.query(
      `SELECT setval('tracking_id_seq', GREATEST((SELECT COALESCE(MAX("id"), 0) FROM "tracking"), 1))`,
    );
    await queryRunner.query(
      `SELECT setval('log_id_seq', GREATEST((SELECT COALESCE(MAX("id"), 0) FROM "log"), 1))`,
    );

    // ---- rename the old heaps; their indexes must vacate their names
    //      (index names are schema-wide, constraint names are per-table) ----
    await queryRunner.query(`ALTER TABLE "tracking" RENAME TO "tracking_old"`);
    await queryRunner.query(`ALTER TABLE "log" RENAME TO "log_old"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_tracking_createdAt"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_log_IMEI"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_log_protocol"`);

    // ---- partitioned parents with the full old column set ----
    await queryRunner.query(
      `CREATE TABLE "tracking" (
        "id" bigint NOT NULL DEFAULT nextval('tracking_id_seq'),
        "lat" double precision,
        "long" double precision,
        "address" character varying NOT NULL DEFAULT '',
        "battery" integer NOT NULL DEFAULT 0,
        "kilomets" integer NOT NULL DEFAULT 0,
        "calories" integer NOT NULL DEFAULT 0,
        "minutes" integer NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        "rentId" integer,
        CONSTRAINT "PK_tracking_id_createdAt" PRIMARY KEY ("id", "createdAt")
      ) PARTITION BY RANGE ("createdAt")`,
    );
    await queryRunner.query(
      `CREATE TABLE "log" (
        "id" bigint NOT NULL DEFAULT nextval('log_id_seq'),
        "IMEI" character varying,
        "log_message" jsonb NOT NULL,
        "protocol" character varying,
        "isNewModel" boolean,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_log_id_created_at" PRIMARY KEY ("id", "created_at")
      ) PARTITION BY RANGE ("created_at")`,
    );

    // ---- partitions: monthly for current month + next 2, then DEFAULT ----
    const months = partitionMonths(3);
    for (const { suffix, from, to } of months) {
      await queryRunner.query(
        `CREATE TABLE "tracking_${suffix}" PARTITION OF "tracking" FOR VALUES FROM ('${from}') TO ('${to}')`,
      );
      await queryRunner.query(
        `CREATE TABLE "log_${suffix}" PARTITION OF "log" FOR VALUES FROM ('${from}') TO ('${to}')`,
      );
    }
    await queryRunner.query(
      `CREATE TABLE "tracking_default" PARTITION OF "tracking" DEFAULT`,
    );
    await queryRunner.query(
      `CREATE TABLE "log_default" PARTITION OF "log" DEFAULT`,
    );

    // ---- copy data (explicit column lists; rows route to their monthly
    //      partition, anything older falls into DEFAULT) ----
    await queryRunner.query(
      `INSERT INTO "tracking"
         ("id", "lat", "long", "address", "battery", "kilomets",
          "calories", "minutes", "createdAt", "updatedAt", "rentId")
       SELECT "id", "lat", "long", "address", "battery", "kilomets",
          "calories", "minutes", "createdAt", "updatedAt", "rentId"
       FROM "tracking_old"`,
    );
    await queryRunner.query(
      `INSERT INTO "log"
         ("id", "IMEI", "log_message", "protocol", "isNewModel",
          "created_at", "updated_at")
       SELECT "id", "IMEI", "log_message", "protocol", "isNewModel",
          "created_at", "updated_at"
       FROM "log_old"`,
    );

    // ---- parent-level indexes (inherited by every partition) ----
    await queryRunner.query(
      `CREATE INDEX "idx_tracking_createdAt" ON "tracking" ("createdAt")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_tracking_rentId" ON "tracking" ("rentId")`,
    );
    await queryRunner.query(`CREATE INDEX "idx_log_IMEI" ON "log" ("IMEI")`);
    await queryRunner.query(
      `CREATE INDEX "idx_log_protocol" ON "log" ("protocol")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_log_created_at" ON "log" ("created_at")`,
    );

    // ---- FK with the original generated name (drift probe must match) ----
    await queryRunner.query(
      `ALTER TABLE "tracking" ADD CONSTRAINT "FK_c4aa323f7b896c2bf27eb3a226b" FOREIGN KEY ("rentId") REFERENCES "rent"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    // ---- drop the old heaps (the sequences survive: OWNED BY NONE) ----
    await queryRunner.query(`DROP TABLE "tracking_old"`);
    await queryRunner.query(`DROP TABLE "log_old"`);
  }

  /**
   * Best-effort rollback: merge every partition back into one plain heap
   * with the original shapes and re-attach the sequences as the id
   * defaults. Not data-lossy (all partition contents are copied back), but
   * per-month partitioning of course cannot be restored afterwards.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "tracking_rolled" (
        "id" bigint NOT NULL DEFAULT nextval('tracking_id_seq'),
        "lat" double precision,
        "long" double precision,
        "address" character varying NOT NULL DEFAULT '',
        "battery" integer NOT NULL DEFAULT 0,
        "kilomets" integer NOT NULL DEFAULT 0,
        "calories" integer NOT NULL DEFAULT 0,
        "minutes" integer NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        "rentId" integer,
        CONSTRAINT "PK_tracking_rolled" PRIMARY KEY ("id")
      )`,
    );
    await queryRunner.query(
      `INSERT INTO "tracking_rolled"
         ("id", "lat", "long", "address", "battery", "kilomets",
          "calories", "minutes", "createdAt", "updatedAt", "rentId")
       SELECT "id", "lat", "long", "address", "battery", "kilomets",
          "calories", "minutes", "createdAt", "updatedAt", "rentId"
       FROM "tracking"`,
    );
    await queryRunner.query(`DROP TABLE "tracking"`);
    await queryRunner.query(
      `ALTER TABLE "tracking_rolled" RENAME TO "tracking"`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_tracking_createdAt" ON "tracking" ("createdAt")`,
    );
    await queryRunner.query(
      `ALTER TABLE "tracking" ADD CONSTRAINT "FK_c4aa323f7b896c2bf27eb3a226b" FOREIGN KEY ("rentId") REFERENCES "rent"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    await queryRunner.query(
      `CREATE TABLE "log_rolled" (
        "id" bigint NOT NULL DEFAULT nextval('log_id_seq'),
        "IMEI" character varying,
        "log_message" jsonb NOT NULL,
        "protocol" character varying,
        "isNewModel" boolean,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_log_rolled" PRIMARY KEY ("id")
      )`,
    );
    await queryRunner.query(
      `INSERT INTO "log_rolled"
         ("id", "IMEI", "log_message", "protocol", "isNewModel",
          "created_at", "updated_at")
       SELECT "id", "IMEI", "log_message", "protocol", "isNewModel",
          "created_at", "updated_at"
       FROM "log"`,
    );
    await queryRunner.query(`DROP TABLE "log"`);
    await queryRunner.query(`ALTER TABLE "log_rolled" RENAME TO "log"`);
    await queryRunner.query(`CREATE INDEX "idx_log_IMEI" ON "log" ("IMEI")`);
    await queryRunner.query(
      `CREATE INDEX "idx_log_protocol" ON "log" ("protocol")`,
    );
  }
}

/**
 * First `count` month buckets starting at the current UTC month, as
 * [from, to) ISO date bounds plus `YYYY_MM` suffixes for partition names.
 */
function partitionMonths(count: number): {
  suffix: string;
  from: string;
  to: string;
}[] {
  const now = new Date();
  const out: { suffix: string; from: string; to: string }[] = [];
  for (let i = 0; i < count; i++) {
    const from = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 1),
    );
    const to = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i + 1, 1),
    );
    const suffix = `${from.getUTCFullYear()}_${String(from.getUTCMonth() + 1).padStart(2, '0')}`;
    out.push({
      suffix,
      from: from.toISOString().slice(0, 10),
      to: to.toISOString().slice(0, 10),
    });
  }
  return out;
}
