export enum Status {
  LOCKED = 'LOCKED',
  RENTAL = 'RENTAL',
  PENDING_RENT = 'PENDING_RENT',
  TEMPORARY = 'TEMPORARY',
  UNLOCKED = 'UNLOCKED',
  // Task 2.3 — held by a user's reservation (max RESERVATION_TTL_MINUTES,
  // released automatically by the reservation-expire BullMQ job)
  RESERVED = 'RESERVED',
}

export enum BicycleState {
  STORAGE = 'STORAGE',
  IN_USE = 'IN_USE',
  PENDING_ERROR = 'PENDING_ERROR',
}
export const bicycleStatusReadyRent = 3;
