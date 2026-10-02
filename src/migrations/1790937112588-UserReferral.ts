import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Roadmap 2.4 — user.referredById: nullable self-FK tới "user"(id),
 * ON DELETE SET NULL (referrer bị xoá thì lịch sử giới thiệu vẫn giữ
 * cột, reward đã phát không mất). Kèm index tra cứu theo referrer.
 *
 * Constraint name `FK_adc492faf309ebf60ca6425e183` = đúng tên TypeORM
 * sinh tự do (FK_ + sha1 của "user_referredById") — probe
 * `migration:generate` sau khi run: no changes.
 */
export class UserReferral1790937112588 implements MigrationInterface {
  name = 'UserReferral1790937112588';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "user" ADD "referredById" integer`);
    await queryRunner.query(
      `CREATE INDEX "idx_user_referredById" ON "user" ("referredById") `,
    );
    await queryRunner.query(
      `ALTER TABLE "user" ADD CONSTRAINT "FK_adc492faf309ebf60ca6425e183" FOREIGN KEY ("referredById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user" DROP CONSTRAINT "FK_adc492faf309ebf60ca6425e183"`,
    );
    await queryRunner.query(`DROP INDEX "public"."idx_user_referredById"`);
    await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "referredById"`);
  }
}
