import { BadRequestException, Injectable } from '@nestjs/common';
import { RentStatus } from './rent.constant';
import { Status } from '@modules/bicycle/bicycle.constants';

/**
 * The SINGLE source of truth for trip/bicycle lifecycle transitions.
 * Every code path that mutates Rent.status or Bicycle.status must go
 * through here — previously this logic was duplicated in three places
 * (bicycle unlock confirm, lock telemetry handler, rent end/cancel)
 * with subtly different guards.
 *
 * Identity (from === to) is always an allowed no-op: telemetry packets
 * are at-least-once and may repeat.
 */

const TRIP_TRANSITIONS: Record<RentStatus, RentStatus[]> = {
  [RentStatus.PENDING_RENT]: [
    RentStatus.ACTIVE, // telemetry first-unlock packet / unlock confirm
    RentStatus.CANCELLED, // cancelPendingRent
    RentStatus.COMPLETED, // manualEndRent
    RentStatus.REFUND, // refundRent (non-completed)
  ],
  [RentStatus.ACTIVE]: [
    RentStatus.TEMPORARY, // lock packet (temporary close)
    RentStatus.COMPLETED, // endRent tx / manualEndRent
    RentStatus.REFUND,
  ],
  [RentStatus.TEMPORARY]: [
    RentStatus.ACTIVE, // unlock packet (re-open)
    RentStatus.PENDING_RETURN, // endRent claim
    RentStatus.COMPLETED, // endRent tx / manualEndRent
    RentStatus.REFUND,
  ],
  [RentStatus.PENDING_RETURN]: [
    RentStatus.COMPLETED, // endRent tx
  ],
  [RentStatus.COMPLETED]: [
    RentStatus.REFUND, // refundRent
  ],
  // Terminal states
  [RentStatus.CANCELLED]: [],
  [RentStatus.REFUND]: [],
};

const BICYCLE_TRANSITIONS: Record<Status, Status[]> = {
  [Status.LOCKED]: [
    Status.PENDING_RENT, // unlock claim
    Status.UNLOCKED, // idle-open telemetry packet
    Status.RESERVED, // reservation hold (task 2.3)
  ],
  [Status.RESERVED]: [
    Status.PENDING_RENT, // unlock claim by the holding user (converted)
    Status.LOCKED, // expire / cancel / auto-replace
  ],
  [Status.PENDING_RENT]: [
    Status.RENTAL, // unlock confirmed
    Status.LOCKED, // cancelPendingRent / claim rollback
  ],
  [Status.RENTAL]: [
    Status.TEMPORARY, // lock packet
    Status.LOCKED, // endRent / manualEndRent tx
  ],
  [Status.TEMPORARY]: [
    Status.RENTAL, // unlock packet (re-open)
    Status.LOCKED, // endRent / manualEndRent tx
  ],
  [Status.UNLOCKED]: [
    Status.LOCKED, // idle-close telemetry packet
  ],
};

@Injectable()
export class TripStateService {
  canTripTransition(from: RentStatus, to: RentStatus): boolean {
    if (from === to) return true; // idempotent no-op
    return (TRIP_TRANSITIONS[from] ?? []).includes(to);
  }

  /** User-facing paths: an illegal transition is a bug or misuse → 400. */
  assertTripTransition(from: RentStatus, to: RentStatus): void {
    if (!this.canTripTransition(from, to)) {
      throw new BadRequestException(`Illegal trip transition: ${from} → ${to}`);
    }
  }

  canBicycleTransition(from: Status, to: Status): boolean {
    if (from === to) return true;
    return (BICYCLE_TRANSITIONS[from] ?? []).includes(to);
  }

  assertBicycleTransition(from: Status, to: Status): void {
    if (!this.canBicycleTransition(from, to)) {
      throw new BadRequestException(
        `Illegal bicycle transition: ${from} → ${to}`,
      );
    }
  }
}
