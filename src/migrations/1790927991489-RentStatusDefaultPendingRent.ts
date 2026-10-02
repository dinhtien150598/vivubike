import { MigrationInterface, QueryRunner } from 'typeorm';

export class RentStatusDefaultPendingRent1790927991489 implements MigrationInterface {
  name = 'RentStatusDefaultPendingRent1790927991489';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "notification_templates_topics" DROP CONSTRAINT "FK_f0fd7b3af01f00bc52eae63a408"`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent" ALTER COLUMN "status" SET DEFAULT 'PENDING_RENT'`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_templates_topics" ADD CONSTRAINT "FK_f0fd7b3af01f00bc52eae63a408" FOREIGN KEY ("templateId") REFERENCES "notification_template"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "notification_templates_topics" DROP CONSTRAINT "FK_f0fd7b3af01f00bc52eae63a408"`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent" ALTER COLUMN "status" SET DEFAULT 'ACTIVE'`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_templates_topics" ADD CONSTRAINT "FK_f0fd7b3af01f00bc52eae63a408" FOREIGN KEY ("templateId") REFERENCES "notification_template"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }
}
