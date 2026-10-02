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
   * THE single implementation of the top-up settlement math that was
   * copy-pasted across every payment path. Pure computation — the
   * caller persists via adjust() inside its transaction and uses the
   * result for the debt/top-up notification texts.
   *
   * Business rules (preserved from the original copies):
   *  - an existing debtPoints balance is cleared FIRST,
   *  - if the credit doesn't cover the debt, the remainder stays as
   *    debt and the wallet balance is reduced by that remainder
   *    (historical quirk — see note below),
   *  - a negative (overdraft) balance without debtPoints is topped up,
   *    notification-wise treated as partial debt payment.
   *
   * Known quirk KEPT as-is: in the debt-partial branch the original
   * code reduces the balance again by the remaining debt
   * (`userPoint = userPoint - debtPointAfterChange`), which double-
   * charges the wallet. Changing it would alter money behavior —
   * flagged for product review in a later round.
   *
   * FIX vs the original copies: residual debt is now PERSISTED as
   * debtPoints instead of being silently zeroed.
   */
  computeTopUpSettlement(
    before: WalletSnapshot,
    credit: number,
  ): TopUpSettlement {
    let after: WalletSnapshot = { ...before };

    if (before.debtPoints > 0) {
      const remainingDebt = before.debtPoints - credit;
      if (remainingDebt > 0) {
        // credit doesn't cover the debt
        after = {
          points: before.points - remainingDebt,
          debtPoints: remainingDebt,
          promotionPoints: before.promotionPoints,
        };
        return {
          pointsDelta: after.points - before.points,
          debtDelta: after.debtPoints - before.debtPoints,
          debtCleared: credit,
          remainingDebt,
          kind: 'debt-partial',
          after,
        };
      }
      // credit covers (or exceeds) the whole debt
      after = {
        points: before.points + credit - before.debtPoints,
        debtPoints: 0,
        promotionPoints: before.promotionPoints,
      };
      return {
        pointsDelta: after.points - before.points,
        debtDelta: -before.debtPoints,
        debtCleared: before.debtPoints,
        remainingDebt: 0,
        kind: 'debt-full',
        after,
      };
    }

    // no debtPoints — straight credit (overdraft balance flows in here)
    after = {
      points: before.points + credit,
      debtPoints: 0,
      promotionPoints: before.promotionPoints,
    };
    return {
      pointsDelta: credit,
      debtDelta: 0,
      debtCleared: 0,
      remainingDebt: 0,
      kind: before.points < 0 ? 'negative-partial' : 'top-up',
      after,
    };
  }
}
