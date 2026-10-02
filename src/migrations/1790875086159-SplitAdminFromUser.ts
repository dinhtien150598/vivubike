import { MigrationInterface, QueryRunner } from 'typeorm';

export class SplitAdminFromUser1790875086159 implements MigrationInterface {
  name = 'SplitAdminFromUser1790875086159';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ticket_user" DROP CONSTRAINT "FK_2aa37356cdff0afd68bd686a76c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent" DROP CONSTRAINT "FK_7db6372e83f527412d1535a0220"`,
    );
    await queryRunner.query(
      `ALTER TABLE "file" DROP CONSTRAINT "FK_6d2ab44c0a95eef23d952db9a79"`,
    );
    await queryRunner.query(
      `ALTER TABLE "kyc" DROP CONSTRAINT "FK_2ebc270eaf05f52f1ea3d32a13f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" DROP CONSTRAINT "FK_45c0d39d1f9ceeb56942db93cc5"`,
    );
    await queryRunner.query(
      `ALTER TABLE "news" DROP CONSTRAINT "FK_18ab67e7662dbc5d45dc53a6e00"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bill" DROP CONSTRAINT "FK_b57c9190c5a8b16c4a3f1d5171f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_templates_topics" DROP CONSTRAINT "FK_f0fd7b3af01f00bc52eae63a408"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_templates_topics" DROP CONSTRAINT "FK_288bd73fe2c2318e8d1fa98e199"`,
    );
    await queryRunner.query(
      `CREATE TABLE "admin" ("id" SERIAL NOT NULL, "username" character varying NOT NULL, "email" character varying NOT NULL DEFAULT '', "phone" character varying, "fullName" character varying NOT NULL DEFAULT '', "password" character varying NOT NULL DEFAULT '', "status" character varying NOT NULL DEFAULT 'ACTIVE', "lastLogin" TIMESTAMP, "avatarId" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "UQ_5e568e001f9d1b91f67815c580f" UNIQUE ("username"), CONSTRAINT "UQ_605f773f0197434dd12ab652779" UNIQUE ("phone"), CONSTRAINT "UQ_6f7286cfdfda3759658f8f18283" UNIQUE ("avatarId"), CONSTRAINT "REL_6f7286cfdfda3759658f8f1828" UNIQUE ("avatarId"), CONSTRAINT "PK_e032310bcef831fb83101899b10" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "admin_roles" ("adminId" integer NOT NULL, "roleId" integer NOT NULL, CONSTRAINT "PK_67395220ef147312a68be2e8b94" PRIMARY KEY ("adminId", "roleId"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_99157dcf6bebe887c615e879f8" ON "admin_roles" ("adminId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_19708b93e7167e507002652491" ON "admin_roles" ("roleId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "ticket_user" DROP COLUMN "projectId"`,
    );
    await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "delete_flag"`);
    await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "refreshToken"`);
    await queryRunner.query(`UPDATE "user" SET "createdById" = NULL`);
    await queryRunner.query(`UPDATE "bill" SET "createdById" = NULL`);
    await queryRunner.query(`UPDATE "kyc" SET "updatedById" = NULL`);
    await queryRunner.query(`UPDATE "rent" SET "updatedById" = NULL`);
    await queryRunner.query(`UPDATE "news" SET "authorId" = NULL`);
    await queryRunner.query(
      `DELETE FROM "role_permission" WHERE role_id IN (SELECT id FROM "role" WHERE name = 'USER')`,
    );
    await queryRunner.query(`DELETE FROM "role" WHERE name = 'USER'`);
    await queryRunner.query(`DROP TABLE IF EXISTS "project"`);
    await queryRunner.query(
      `ALTER TABLE "admin" ADD CONSTRAINT "FK_6f7286cfdfda3759658f8f18283" FOREIGN KEY ("avatarId") REFERENCES "file"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent" ADD CONSTRAINT "FK_7db6372e83f527412d1535a0220" FOREIGN KEY ("updatedById") REFERENCES "admin"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "kyc" ADD CONSTRAINT "FK_2ebc270eaf05f52f1ea3d32a13f" FOREIGN KEY ("updatedById") REFERENCES "admin"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "bill" ADD CONSTRAINT "FK_b57c9190c5a8b16c4a3f1d5171f" FOREIGN KEY ("createdById") REFERENCES "admin"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "admin_roles" ADD CONSTRAINT "FK_99157dcf6bebe887c615e879f85" FOREIGN KEY ("adminId") REFERENCES "admin"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "admin_roles" ADD CONSTRAINT "FK_19708b93e7167e5070026524914" FOREIGN KEY ("roleId") REFERENCES "role"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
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
      `ALTER TABLE "admin_roles" DROP CONSTRAINT "FK_19708b93e7167e5070026524914"`,
    );
    await queryRunner.query(
      `ALTER TABLE "admin_roles" DROP CONSTRAINT "FK_99157dcf6bebe887c615e879f85"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bill" DROP CONSTRAINT "FK_b57c9190c5a8b16c4a3f1d5171f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "kyc" DROP CONSTRAINT "FK_2ebc270eaf05f52f1ea3d32a13f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" DROP CONSTRAINT "FK_45c0d39d1f9ceeb56942db93cc5"`,
    );
    await queryRunner.query(
      `ALTER TABLE "news" DROP CONSTRAINT "FK_18ab67e7662dbc5d45dc53a6e00"`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent" DROP CONSTRAINT "FK_7db6372e83f527412d1535a0220"`,
    );
    await queryRunner.query(
      `ALTER TABLE "admin" DROP CONSTRAINT "FK_6f7286cfdfda3759658f8f18283"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" ADD "refreshToken" character varying NOT NULL DEFAULT ''`,
    );
    await queryRunner.query(`ALTER TABLE "user" ADD "delete_flag" boolean`);
    await queryRunner.query(
      `ALTER TABLE "ticket_user" ADD "projectId" integer`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_19708b93e7167e507002652491"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_99157dcf6bebe887c615e879f8"`,
    );
    await queryRunner.query(`DROP TABLE "admin_roles"`);
    await queryRunner.query(`DROP TABLE "admin"`);
    await queryRunner.query(
      `ALTER TABLE "notification_templates_topics" ADD CONSTRAINT "FK_288bd73fe2c2318e8d1fa98e199" FOREIGN KEY ("topicId") REFERENCES "notification_topic"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_templates_topics" ADD CONSTRAINT "FK_f0fd7b3af01f00bc52eae63a408" FOREIGN KEY ("templateId") REFERENCES "notification_template"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "bill" ADD CONSTRAINT "FK_b57c9190c5a8b16c4a3f1d5171f" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "kyc" ADD CONSTRAINT "FK_2ebc270eaf05f52f1ea3d32a13f" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "file" ADD CONSTRAINT "FK_6d2ab44c0a95eef23d952db9a79" FOREIGN KEY ("uploadedById") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "rent" ADD CONSTRAINT "FK_7db6372e83f527412d1535a0220" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "project" ("id" SERIAL NOT NULL, "name" character varying NOT NULL, "description" character varying NOT NULL DEFAULT '', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "PK_4d68b1358bb5b766d3e78f32f57" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "ticket_user" ADD CONSTRAINT "FK_2aa37356cdff0afd68bd686a76c" FOREIGN KEY ("projectId") REFERENCES "project"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }
}
