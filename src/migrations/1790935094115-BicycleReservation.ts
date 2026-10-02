import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Task 2.3 — reservation table (user holds a LOCKED bicycle for
 * RESERVATION_TTL_MINUTES before unlocking).
 *
 * NOTE: no enum DDL on purpose — bicycle.status / reservation.status
 * are plain varchar columns in this schema (the TS enums are
 * application-level validation only), so adding Status.RESERVED /
 * ReservationStatus needs no ALTER TYPE.
 */
export class BicycleReservation1790935094115 implements MigrationInterface {
  name = 'BicycleReservation1790935094115';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "reservation" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "bicycleId" integer NOT NULL, "status" character varying NOT NULL DEFAULT 'ACTIVE', "expiresAt" TIMESTAMP NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_48b1f9922368359ab88e8bfa525" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_reservation_bicycleId_status" ON "reservation" ("bicycleId", "status") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_reservation_userId_status" ON "reservation" ("userId", "status") `,
    );
    await queryRunner.query(
      `ALTER TABLE "reservation" ADD CONSTRAINT "FK_529dceb01ef681127fef04d755d" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "reservation" ADD CONSTRAINT "FK_a8f161761151f3aa3a894dd99ae" FOREIGN KEY ("bicycleId") REFERENCES "bicycle"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  // best-effort: PG cannot remove an enum value — but this migration
  // never added one, so a plain table drop is a complete revert.
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "reservation" DROP CONSTRAINT "FK_a8f161761151f3aa3a894dd99ae"`,
    );
    await queryRunner.query(
      `ALTER TABLE "reservation" DROP CONSTRAINT "FK_529dceb01ef681127fef04d755d"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."idx_reservation_userId_status"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."idx_reservation_bicycleId_status"`,
    );
    await queryRunner.query(`DROP TABLE "reservation"`);
  }
}
