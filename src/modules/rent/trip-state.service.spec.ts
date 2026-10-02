import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { Status } from '@modules/bicycle/bicycle.constants';
import { RentStatus } from './rent.constant';
import { TripStateService } from './trip-state.service';

/**
 * Roadmap 3.7 — locks the trip/bicycle transition matrices edge by edge.
 * These lists MUST mirror TRIP_TRANSITIONS / BICYCLE_TRANSITIONS in
 * trip-state.service.ts (the single source of truth for lifecycle
 * mutations). Any change to a matrix without updating this file is a
 * deliberate behavior change and will fail here.
 */

const EXPECTED_TRIP_EDGES: Array<[RentStatus, RentStatus]> = [
  // PENDING_RENT — first unlock / cancel / manual end / refund
  [RentStatus.PENDING_RENT, RentStatus.ACTIVE],
  [RentStatus.PENDING_RENT, RentStatus.CANCELLED],
  [RentStatus.PENDING_RENT, RentStatus.COMPLETED],
  [RentStatus.PENDING_RENT, RentStatus.REFUND],
  // ACTIVE
  [RentStatus.ACTIVE, RentStatus.TEMPORARY],
  [RentStatus.ACTIVE, RentStatus.COMPLETED],
  [RentStatus.ACTIVE, RentStatus.REFUND],
  // TEMPORARY
  [RentStatus.TEMPORARY, RentStatus.ACTIVE],
  [RentStatus.TEMPORARY, RentStatus.PENDING_RETURN],
  [RentStatus.TEMPORARY, RentStatus.COMPLETED],
  [RentStatus.TEMPORARY, RentStatus.REFUND],
  // PENDING_RETURN — only the endRent tx completion
  [RentStatus.PENDING_RETURN, RentStatus.COMPLETED],
  // COMPLETED — refund still possible
  [RentStatus.COMPLETED, RentStatus.REFUND],
  // CANCELLED / REFUND — terminal, no outgoing edges
];

const EXPECTED_BICYCLE_EDGES: Array<[Status, Status]> = [
  // LOCKED — idle-open, unlock claim, reservation hold
  [Status.LOCKED, Status.PENDING_RENT],
  [Status.LOCKED, Status.UNLOCKED],
  [Status.LOCKED, Status.RESERVED],
  // RESERVED — converted by holder, or released back
  [Status.RESERVED, Status.PENDING_RENT],
  [Status.RESERVED, Status.LOCKED],
  // PENDING_RENT
  [Status.PENDING_RENT, Status.RENTAL],
  [Status.PENDING_RENT, Status.LOCKED],
  // RENTAL
  [Status.RENTAL, Status.TEMPORARY],
  [Status.RENTAL, Status.LOCKED],
  // TEMPORARY
  [Status.TEMPORARY, Status.RENTAL],
  [Status.TEMPORARY, Status.LOCKED],
  // UNLOCKED — idle close
  [Status.UNLOCKED, Status.LOCKED],
];

const ALL_TRIP_STATES = Object.values(RentStatus);
const ALL_BICYCLE_STATES = Object.values(Status);

describe('TripStateService', () => {
  const service = new TripStateService();

  describe('canTripTransition — full matrix', () => {
    it('allows exactly the documented legal edges', () => {
      for (const from of ALL_TRIP_STATES) {
        for (const to of ALL_TRIP_STATES) {
          const legal =
            from === to ||
            EXPECTED_TRIP_EDGES.some(([f, t]) => f === from && t === to);
          expect({
            from,
            to,
            got: service.canTripTransition(from, to),
          }).toEqual({ from, to, got: legal });
        }
      }
    });

    it('identity transitions are always allowed no-ops (at-least-once telemetry)', () => {
      for (const state of ALL_TRIP_STATES) {
        expect(service.canTripTransition(state, state)).toBe(true);
      }
    });

    it('terminal states (CANCELLED, REFUND) reject every non-identity target', () => {
      for (const terminal of [RentStatus.CANCELLED, RentStatus.REFUND]) {
        for (const to of ALL_TRIP_STATES) {
          if (to === terminal) continue;
          expect(service.canTripTransition(terminal, to)).toBe(false);
        }
      }
    });

    it('REGRESSION: PENDING_RETURN → ACTIVE is illegal (telemetry re-activation bug)', () => {
      // A stray unlock packet after the user claimed end-rent must never
      // flip the trip back to ACTIVE.
      expect(
        service.canTripTransition(RentStatus.PENDING_RETURN, RentStatus.ACTIVE),
      ).toBe(false);
      expect(() =>
        service.assertTripTransition(
          RentStatus.PENDING_RETURN,
          RentStatus.ACTIVE,
        ),
      ).toThrow(BadRequestException);
    });

    it('REGRESSION: CANCELLED → ACTIVE is illegal (cancelled trip resurrected by a late packet)', () => {
      expect(
        service.canTripTransition(RentStatus.CANCELLED, RentStatus.ACTIVE),
      ).toBe(false);
    });
  });

  describe('canBicycleTransition — full matrix', () => {
    it('allows exactly the documented legal edges', () => {
      for (const from of ALL_BICYCLE_STATES) {
        for (const to of ALL_BICYCLE_STATES) {
          const legal =
            from === to ||
            EXPECTED_BICYCLE_EDGES.some(([f, t]) => f === from && t === to);
          expect({
            from,
            to,
            got: service.canBicycleTransition(from, to),
          }).toEqual({ from, to, got: legal });
        }
      }
    });

    it('identity transitions are always allowed no-ops', () => {
      for (const state of ALL_BICYCLE_STATES) {
        expect(service.canBicycleTransition(state, state)).toBe(true);
      }
    });

    it('RESERVED edges: LOCKED → RESERVED hold, RESERVED → PENDING_RENT conversion, RESERVED → LOCKED release', () => {
      expect(service.canBicycleTransition(Status.LOCKED, Status.RESERVED)).toBe(
        true,
      );
      expect(
        service.canBicycleTransition(Status.RESERVED, Status.PENDING_RENT),
      ).toBe(true);
      expect(service.canBicycleTransition(Status.RESERVED, Status.LOCKED)).toBe(
        true,
      );
      // A reserved bike can NOT be unlocked straight into a rental or
      // idle-opened by telemetry.
      expect(service.canBicycleTransition(Status.RESERVED, Status.RENTAL)).toBe(
        false,
      );
      expect(
        service.canBicycleTransition(Status.RESERVED, Status.UNLOCKED),
      ).toBe(false);
    });
  });

  describe('assert helpers', () => {
    it('assertTripTransition resolves on legal edges', () => {
      expect(() =>
        service.assertTripTransition(
          RentStatus.PENDING_RENT,
          RentStatus.ACTIVE,
        ),
      ).not.toThrow();
    });

    it('assertTripTransition throws BadRequestException naming the illegal edge', () => {
      expect(() =>
        service.assertTripTransition(
          RentStatus.PENDING_RETURN,
          RentStatus.ACTIVE,
        ),
      ).toThrow(BadRequestException);
      expect(() =>
        service.assertTripTransition(
          RentStatus.PENDING_RETURN,
          RentStatus.ACTIVE,
        ),
      ).toThrow(/Illegal trip transition: PENDING_RETURN → ACTIVE/);
    });

    it('assertBicycleTransition throws BadRequestException naming the illegal edge', () => {
      expect(() =>
        service.assertBicycleTransition(Status.RESERVED, Status.RENTAL),
      ).toThrow(/Illegal bicycle transition: RESERVED → RENTAL/);
    });
  });
});
