import { MigrationInterface, QueryRunner } from 'typeorm';

export class SyncSchema1790882919116 implements MigrationInterface {
  name = 'SyncSchema1790882919116';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "notification_templates_topics" DROP CONSTRAINT "FK_f0fd7b3af01f00bc52eae63a408"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_templates_topics" DROP CONSTRAINT "FK_288bd73fe2c2318e8d1fa98e199"`,
    );
    await queryRunner.query(
      `ALTER TABLE "coupon_template" ALTER COLUMN "code" SET DEFAULT gen_random_uuid()`,
    );
    await queryRunner.query(
      `ALTER TABLE "payment" ALTER COLUMN "referenceNumber" SET DEFAULT gen_random_uuid()`,
    );
    await queryRunner.query(
      `ALTER TABLE "lock" ALTER COLUMN "code" SET DEFAULT gen_random_uuid()`,
    );
    await queryRunner.query(
      `ALTER TABLE "lock" ALTER COLUMN "password" SET DEFAULT gen_random_uuid()`,
    );
    await queryRunner.query(
      `ALTER TABLE "lock" ALTER COLUMN "bluetoothMAC" SET DEFAULT gen_random_uuid()`,
    );
    await queryRunner.query(
      `ALTER TABLE "lock" ALTER COLUMN "IMEI" SET DEFAULT gen_random_uuid()`,
    );
    await queryRunner.query(
      `ALTER TABLE "news" ADD CONSTRAINT "FK_18ab67e7662dbc5d45dc53a6e00" FOREIGN KEY ("authorId") REFERENCES "admin"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_templates_topics" ADD CONSTRAINT "FK_288bd73fe2c2318e8d1fa98e199" FOREIGN KEY ("topicId") REFERENCES "notification_topic"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_templates_topics" ADD CONSTRAINT "FK_f0fd7b3af01f00bc52eae63a408" FOREIGN KEY ("templateId") REFERENCES "notification_template"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "notification_templates_topics" DROP CONSTRAINT "FK_f0fd7b3af01f00bc52eae63a408"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_templates_topics" DROP CONSTRAINT "FK_288bd73fe2c2318e8d1fa98e199"`,
    );
    await queryRunner.query(
      `ALTER TABLE "news" DROP CONSTRAINT "FK_18ab67e7662dbc5d45dc53a6e00"`,
    );
    await queryRunner.query(
      `ALTER TABLE "lock" ALTER COLUMN "IMEI" SET DEFAULT '73acc99a-baee-4352-a5c5-47452314a137'`,
    );
    await queryRunner.query(
      `ALTER TABLE "lock" ALTER COLUMN "bluetoothMAC" SET DEFAULT '14e73b44-cb8b-40f4-9369-d2f5e4670bbb'`,
    );
    await queryRunner.query(
      `ALTER TABLE "lock" ALTER COLUMN "password" SET DEFAULT '3995cd00-de0e-4558-9f26-b2d521893087'`,
    );
    await queryRunner.query(
      `ALTER TABLE "lock" ALTER COLUMN "code" SET DEFAULT '677c8ce2-b5cc-448a-b34b-76f24dbf81ee'`,
    );
    await queryRunner.query(
      `ALTER TABLE "payment" ALTER COLUMN "referenceNumber" SET DEFAULT 'e47fbd57-3e5d-4b66-a5dc-4d855a447a1b'`,
    );
    await queryRunner.query(
      `ALTER TABLE "coupon_template" ALTER COLUMN "code" SET DEFAULT '7de22e78-e876-4287-bbfc-f4dc765069d7'`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_templates_topics" ADD CONSTRAINT "FK_288bd73fe2c2318e8d1fa98e199" FOREIGN KEY ("topicId") REFERENCES "notification_topic"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_templates_topics" ADD CONSTRAINT "FK_f0fd7b3af01f00bc52eae63a408" FOREIGN KEY ("templateId") REFERENCES "notification_template"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }
}
