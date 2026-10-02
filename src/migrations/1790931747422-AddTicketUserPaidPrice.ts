import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTicketUserPaidPrice1790931747422 implements MigrationInterface {
  name = 'AddTicketUserPaidPrice1790931747422';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ticket_user" ADD "paidPrice" integer`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ticket_user" DROP COLUMN "paidPrice"`,
    );
  }
}
