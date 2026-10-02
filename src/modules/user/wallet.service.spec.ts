import { describe, expect, it } from 'vitest';
import { DataSource } from 'typeorm';
import { WalletService, WalletSnapshot } from './wallet.service';

/**
 * Roadmap 3.7 — locks computeTopUpSettlement EXACT value by value.
 * The debt-partial branch contains a KNOWN, DELIBERATELY KEPT quirk:
 * the wallet balance is additionally reduced by the residual debt
 * (double charge — flagged for product review). These tests document
 * the current money behavior; if the quirk is ever fixed, the values
 * here MUST be updated in the same commit.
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
    it('clears what it can, keeps residual debt, and applies the balance-reduction quirk', () => {
      // 100 points, 50 debt, top up 30 → residual 50-30=20 charged
      // against the balance too: 100-20=80 (NOT 130 — quirk).
      const r = service.computeTopUpSettlement(snap(100, 50, 10), 30);
      expect(r).toEqual({
        pointsDelta: -20,
        debtDelta: -30,
        debtCleared: 30,
        remainingDebt: 20,
        kind: 'debt-partial',
        after: { points: 80, debtPoints: 20, promotionPoints: 10 },
      });
    });

    it('zero credit against existing debt: full residual hits the balance', () => {
      const r = service.computeTopUpSettlement(snap(100, 50), 0);
      expect(r.kind).toBe('debt-partial');
      expect(r.debtCleared).toBe(0);
      expect(r.remainingDebt).toBe(50);
      expect(r.after).toEqual({
        points: 50,
        debtPoints: 50,
        promotionPoints: 0,
      });
      expect(r.pointsDelta).toBe(-50);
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

    it('negative credit passes straight through (no guard in current code — locked as-is)', () => {
      const r = service.computeTopUpSettlement(snap(100), -10);
      expect(r.kind).toBe('top-up');
      expect(r.after.points).toBe(90);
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
