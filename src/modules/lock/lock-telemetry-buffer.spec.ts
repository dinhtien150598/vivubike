import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LockService } from './lock.service';

/**
 * Roadmap 3.5 — telemetry write-behind buffer + sync_status_user_rent
 * emit throttle in LockService. The buffer collapses Lock UPDATEs for
 * the same IMEI inside a 2s window (last-write-wins per field); the
 * throttle lets HEARTBEAT/LOCK_STATUS/POSITION emit at most once per
 * IMEI per 30s (LOCK/UNLOCK bypass — decided in createMessageData).
 *
 * DB is stubbed (flushLockUpdate) — only the in-memory mechanics run.
 */
describe('LockService telemetry buffer (roadmap 3.5)', () => {
  const service = new LockService(
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
  );
  const buffer = () => service['pendingLockUpdates'];
  // spy target is a private method — project eslint has no-explicit-any
  // off, but keep the cast narrow anyway so the mock stays typed.
  const spyFlush = () =>
    vi.spyOn(
      service as unknown as {
        flushLockUpdate: (
          imei: string,
          update: Record<string, unknown>,
        ) => Promise<boolean>;
      },
      'flushLockUpdate',
    );

  beforeEach(() => {
    vi.useFakeTimers();
    buffer().clear();
    service['lastSyncEmitAt'].clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('syncEmitThrottlePassed (30s per IMEI)', () => {
    it('passes for an IMEI that never emitted', () => {
      expect(service['syncEmitThrottlePassed']('IMEI-A')).toBe(true);
    });

    it('blocks within 30s of the last emit, passes after', () => {
      service['lastSyncEmitAt'].set('IMEI-A', Date.now() - 29_000);
      expect(service['syncEmitThrottlePassed']('IMEI-A')).toBe(false);
      service['lastSyncEmitAt'].set('IMEI-A', Date.now() - 31_000);
      expect(service['syncEmitThrottlePassed']('IMEI-A')).toBe(true);
    });

    it('is per-IMEI — one throttled lock does not silence another', () => {
      service['lastSyncEmitAt'].set('IMEI-A', Date.now());
      expect(service['syncEmitThrottlePassed']('IMEI-B')).toBe(true);
    });
  });

  describe('bufferLockUpdate (2s write-behind window)', () => {
    it('merges packets for the same IMEI into one entry, last-write-wins', () => {
      service['bufferLockUpdate']('IMEI-A', { battery: 50 } as never);
      service['bufferLockUpdate']('IMEI-A', {
        battery: 45,
        isLocked: true,
      } as never);
      expect(buffer().size).toBe(1);
      expect(buffer().get('IMEI-A')!.update).toEqual({
        battery: 45,
        isLocked: true,
      });
    });

    it('keeps IMEIs independent', () => {
      service['bufferLockUpdate']('IMEI-A', { battery: 50 } as never);
      service['bufferLockUpdate']('IMEI-B', { battery: 60 } as never);
      expect(buffer().size).toBe(2);
    });

    it('flushes the merged update once after the 2s window', () => {
      const flush = spyFlush().mockResolvedValue(true);
      service['bufferLockUpdate']('IMEI-A', { battery: 50 } as never);
      service['bufferLockUpdate']('IMEI-A', { battery: 45 } as never);
      vi.advanceTimersByTime(1_999);
      expect(flush).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(flush).toHaveBeenCalledExactlyOnceWith('IMEI-A', {
        battery: 45,
      });
      expect(buffer().size).toBe(0);
    });
  });

  describe('takePendingLockUpdate + onModuleDestroy', () => {
    it('returns and clears pending state so the caller can flush + emit', () => {
      service['bufferLockUpdate']('IMEI-A', { battery: 50 } as never);
      const pending = service['takePendingLockUpdate']('IMEI-A');
      expect(pending).toEqual({ battery: 50 });
      expect(buffer().size).toBe(0);
      expect(service['takePendingLockUpdate']('IMEI-A')).toEqual({});
    });

    it('onModuleDestroy flushes every pending update', async () => {
      const flush = spyFlush().mockResolvedValue(true);
      service['bufferLockUpdate']('IMEI-A', { battery: 50 } as never);
      service['bufferLockUpdate']('IMEI-B', { battery: 60 } as never);
      await service.onModuleDestroy();
      expect(flush).toHaveBeenCalledTimes(2);
      expect(buffer().size).toBe(0);
    });
  });
});
