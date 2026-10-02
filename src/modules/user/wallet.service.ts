import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';

export interface WalletSnapshot {
  points: number;
  debtPoints: number;
  promotionPoints: number;
}

export type SettlementKind =
  'debt-partial' | 'debt-full' | 'negative-partial' | 'top-up';

export interface TopUpSettlement {
  pointsDelta: number;
  debtDelta: number;
  /** Amount of debt actually cleared by this top-up. */
  debtCleared: number;
  /** Debt that remains after this top-up. */
  remainingDebt: number;
  kind: SettlementKind;
  /** Wallet state after applying the deltas. */
  after: WalletSnapshot;
}

/**
 * The ONLY sanctioned path for mutating user wallet columns
 * (points / debtPoints / promotionPoints). All writes are SQL deltas
 * inside the caller's transaction — never read-modify-write in JS.
 */
@Injectable()
export class WalletService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  /**
   * Locks the user's wallet row (FOR UPDATE) and returns the current
   * snapshot. MUST be called inside a transaction — the row lock is
   * what makes concurrent settlements safe.
   */
  async lockWallet(
    txm: EntityManager,
    userId: number,
  ): Promise<WalletSnapshot> {
    const rows = await txm.query(
      `SELECT points, "debtPoints", "promotionPoints"
       FROM "user" WHERE id = $1 FOR UPDATE`,
      [userId],
    );
    if (!rows.length) {
      throw new Error(`Wallet not found for user ${userId}`);
    }
    return {
      points: Number(rows[0].points),
      debtPoints: Number(rows[0].debtPoints),
      promotionPoints: Number(rows[0].promotionPoints),
    };
  }

  /**
   * Applies point deltas atomically and returns the post-update wallet.
   */
  async adjust(
    txm: EntityManager,
    userId: number,
    delta: { points?: number; debtPoints?: number; promotionPoints?: number },
  ): Promise<WalletSnapshot> {
    const sets = Object.entries(delta)
      .map(([column, value]) => `"${column}" = "${column}" + (${+value})`)
      .join(', ');
    const rows = await txm.query(
      `UPDATE "user" SET ${sets} WHERE id = $1
       RETURNING points, "debtPoints", "promotionPoints"`,
      [userId],
    );
    if (!rows.length) {
      throw new Error(`Wallet not found for user ${userId}`);
    }
    return {
      points: Number(rows[0].points),
      debtPoints: Number(rows[0].debtPoints),
      promotionPoints: Number(rows[0].promotionPoints),
    };
  }

  /**
   * THE single implementation of the top-up settlement math. Pure
   * computation — the caller persists via adjust() inside its
   * transaction and uses the result for the notification texts.
   *
   * Debt rule (CONFIRMED by product, 2026-10-02): mọi lần nạp luôn
   * TẤT TOÁN HẾT nợ trước — credit trừ nợ trước, phần nợ còn thiếu
   * lấy tiếp từ balance (có thể âm); phần thừa mới là điểm đi tiếp.
   * Không để nợ treo/cộng dồn khi user đã nạp tiền.
   *
   *   debtPaid  = min(debtPoints, credit)
   *   leftover  = credit − debtPaid   → cộng vào points
   *   debt còn  = debtPoints − debtPaid (0 khi đã tất toán đủ)
   */
  computeTopUpSettlement(
    before: WalletSnapshot,
    credit: number,
  ): TopUpSettlement {
    const debtPaid = Math.min(before.debtPoints, Math.max(credit, 0));
    const leftover = Math.max(credit, 0) - debtPaid;

    const after: WalletSnapshot = {
      points: before.points + leftover,
      debtPoints: before.debtPoints - debtPaid,
      promotionPoints: before.promotionPoints,
    };

    let kind: TopUpSettlement['kind'];
    if (before.debtPoints > 0) {
      kind = after.debtPoints > 0 ? 'debt-partial' : 'debt-full';
    } else {
      kind = before.points < 0 ? 'negative-partial' : 'top-up';
    }

    return {
      pointsDelta: after.points - before.points,
      debtDelta: after.debtPoints - before.debtPoints,
      debtCleared: debtPaid,
      remainingDebt: after.debtPoints,
      kind,
      after,
    };
  }
}
