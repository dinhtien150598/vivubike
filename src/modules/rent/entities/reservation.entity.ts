import Bicycle from '@modules/bicycle/entities/bicycle.entity';
import User from '@modules/user/entities/user.entity';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * Task 2.3 — a user holds one LOCKED bicycle at a station for
 * RESERVATION_TTL_MINUTES (default 10) before unlocking it.
 *
 * Lifecycle: ACTIVE → EXPIRED (BullMQ reservation-expire job)
 *                 → CONVERTED (the holder unlocked → startRent)
 *                 → CANCELLED (holder cancel / auto-replace by a new hold)
 *
 * One ACTIVE reservation per bicycle and per user is enforced in the
 * service layer (guarded writes + auto-replace) — the partial unique
 * index Postgres would need can't be declared through decorators.
 */
export enum ReservationStatus {
  ACTIVE = 'ACTIVE',
  EXPIRED = 'EXPIRED',
  CONVERTED = 'CONVERTED',
  CANCELLED = 'CANCELLED',
}

@Entity()
@Index('idx_reservation_userId_status', ['userId', 'status'])
@Index('idx_reservation_bicycleId_status', ['bicycleId', 'status'])
class Reservation {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @Column()
  bicycleId: number;

  @Column({ enum: ReservationStatus, default: ReservationStatus.ACTIVE })
  status: ReservationStatus;

  @Column()
  expiresAt: Date;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn({ select: false })
  updatedAt: Date;

  // ======relation=======
  @JoinColumn({ name: 'userId' })
  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  user: User;

  @JoinColumn({ name: 'bicycleId' })
  @ManyToOne(() => Bicycle, { onDelete: 'NO ACTION' })
  bicycle: Bicycle;
}

export default Reservation;
