import { describe, expect, it } from 'vitest';
import { DataSource } from 'typeorm';
import { WalletService, WalletSnapshot } from './wallet.service';

/**
 * Locks computeTopUpSettlement under the PRODUCT-CONFIRMED debt rule
 * (2026-10-02): "khi tiền nợ vẫn còn, sẽ luôn phải trả hết nợ trước —
 * không cho kiểu cộng dồn tiền nợ".
 *
 *   debtPaid  = min(debtPoints, credit)  — credit tất toán nợ trước
 *   leftover  = credit − debtPaid        — mới về balance
 *   net (points − debt) luôn tăng đúng bằng credit, không mất mát.
 *
 * computeTopUpSettlement is pure — the injected DataSource is unused,
 * so we pass null.
 */
const service = new WalletService(null as unknown as DataSource);

const snap = (
  points: number,
  debtPoints = 0,
  promotionPoints = 0,
): WalletSnapshot => ({ points, debtPoints, promotionPoints });

describe('WalletService.computeTopUpSettlement', () => {
  describe('debt-partial (credit < debt)', () => {
    it('credit pays the debt first — balance untouched, debt reduces by credit', () => {
      // 100 points, 50 debt, top up 30 → debt 50→20, points giữ 100.
      // Net tăng đúng +30 (100−50=50 → 100−20=80).
      const r = service.computeTopUpSettlement(snap(100, 50, 10), 30);
      expect(r).toEqual({
        pointsDelta: 0,
        debtDelta: -30,
        debtCleared: 30,
        remainingDebt: 20,
        kind: 'debt-partial',
        after: { points: 100, debtPoints: 20, promotionPoints: 10 },
      });
    });

    it('zero credit: nothing moves (no double-charge regression)', () => {
      const r = service.computeTopUpSettlement(snap(100, 50), 0);
      expect(r.kind).toBe('debt-partial');
      expect(r.debtCleared).toBe(0);
      expect(r.remainingDebt).toBe(50);
      // Regression: the old quirk subtracted the full debt from the
      // balance even with zero credit (100 → 50).
      expect(r.after.points).toBe(100);
      expect(r.pointsDelta).toBe(0);
    });

    it('overdraft balance with debt: credit eats debt then balance', () => {
      // -10 points + 20 debt + 30 credit → debt paid 20, leftover 10
      // → points -10+10 = 0, debt 0.
      const r = service.computeTopUpSettlement(snap(-10, 20), 30);
      expect(r).toEqual({
        pointsDelta: 10,
        debtDelta: -20,
        debtCleared: 20,
        remainingDebt: 0,
        // debt fully settled → debt-full (not partial), even though the
        // credit also had to lift a negative balance.
        kind: 'debt-full',
        after: { points: 0, debtPoints: 0, promotionPoints: 0 },
      });
    });
  });

  describe('debt-full (credit >= debt)', () => {
    it('credit exceeding the debt pockets the remainder', () => {
      const r = service.computeTopUpSettlement(snap(100, 50, 10), 80);
      expect(r).toEqual({
        pointsDelta: 30,
        debtDelta: -50,
        debtCleared: 50,
        remainingDebt: 0,
        kind: 'debt-full',
        after: { points: 130, debtPoints: 0, promotionPoints: 10 },
      });
    });

    it('credit exactly equal to the debt settles to zero debt (equality goes to debt-full)', () => {
      const r = service.computeTopUpSettlement(snap(100, 50), 50);
      expect(r.kind).toBe('debt-full');
      expect(r.remainingDebt).toBe(0);
      expect(r.after).toEqual({
        points: 100,
        debtPoints: 0,
        promotionPoints: 0,
      });
      expect(r.pointsDelta).toBe(0);
    });
  });

  describe('negative-partial (overdraft balance, no debtPoints)', () => {
    it('tops the negative balance up and is tagged negative-partial', () => {
      const r = service.computeTopUpSettlement(snap(-40, 0, 5), 30);
      expect(r).toEqual({
        pointsDelta: 30,
        debtDelta: 0,
        debtCleared: 0,
        remainingDebt: 0,
        kind: 'negative-partial',
        after: { points: -10, debtPoints: 0, promotionPoints: 5 },
      });
    });
  });

  describe('plain top-up (no debt, non-negative balance)', () => {
    it('adds the credit straight to points', () => {
      const r = service.computeTopUpSettlement(snap(100, 0, 5), 20);
      expect(r).toEqual({
        pointsDelta: 20,
        debtDelta: 0,
        debtCleared: 0,
        remainingDebt: 0,
        kind: 'top-up',
        after: { points: 120, debtPoints: 0, promotionPoints: 5 },
      });
    });

    it('zero credit on a healthy wallet is a no-op top-up', () => {
      const r = service.computeTopUpSettlement(snap(100), 0);
      expect(r.kind).toBe('top-up');
      expect(r.pointsDelta).toBe(0);
      expect(r.after).toEqual({
        points: 100,
        debtPoints: 0,
        promotionPoints: 0,
      });
    });

    it('negative credit is clamped to zero (safety guard, locked)', () => {
      // A negative credit would mint points — callers validate amounts
      // upstream; the settlement clamps instead of trusting them.
      const r = service.computeTopUpSettlement(snap(100), -10);
      expect(r.kind).toBe('top-up');
      expect(r.after.points).toBe(100);
    });
  });

  it('promotionPoints are never touched by any settlement kind', () => {
    for (const [before, credit] of [
      [snap(10, 100, 777), 5],
      [snap(10, 20, 777), 50],
      [snap(-5, 0, 777), 50],
      [snap(10, 0, 777), 50],
    ] as Array<[WalletSnapshot, number]>) {
      expect(
        service.computeTopUpSettlement(before, credit).after.promotionPoints,
      ).toBe(777);
    }
  });
});
