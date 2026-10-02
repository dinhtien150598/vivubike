import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Ticket-flow redesign 2026-10-02 — vé DAY/BLOCK thống nhất cơ chế pass
 * của vé MONTH: một pass dùng cho NHIỀU chuyến (quét mã → mở xe → trả →
 * mở xe khác đi tiếp trong cửa sổ hiệu lực). UNIQUE trên rent.ticketId
 * (constraint REL_... trên cột ticketId của rent, sinh từ @OneToOne cũ)
 * chặn chuyến thứ hai tham chiếu cùng pass → drop. Quan hệ entity đổi
 * thành ManyToOne/OneToMany nên schema generate không còn sinh lại
 * constraint này.
 *
 * Backfill: không cần — TicketUser DAY/BLOCK đang USED giữ nguyên dữ
 * liệu; chỉ ý nghĩa nghiệp vụ của (status, startTime, endTime) đổi.
 */
export class TicketMultiRide1790960084000 implements MigrationInterface {
  name = 'TicketMultiRide1790960084000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "rent" DROP CONSTRAINT "REL_30c9b35027f9da2e63054e262a"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Re-adding UNIQUE requires every ticketId to be distinct again —
    // only safe on data written before the multi-ride rollout.
    await queryRunner.query(
      `ALTER TABLE "rent" ADD CONSTRAINT "REL_30c9b35027f9da2e63054e262a" UNIQUE ("ticketId")`,
    );
  }
}
