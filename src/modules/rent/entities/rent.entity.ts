import Bicycle from '@modules/bicycle/entities/bicycle.entity';
import Rating from '@modules/rating/entities/rating.entity';
import Station from '@modules/station/entities/station.entity';
import TicketUser from '@modules/ticket/entities/ticketUser.entity';
import Tracking from '@modules/tracking/entities/tracking.entity';
import User from '@modules/user/entities/user.entity';
import Admin from '@modules/admin/entities/admin.entity';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import Bill from '../../bill/entities/bill.entity';
import Organization from '../../organization/entities/organization.entity';
import { PaymentStatus, RentStatus } from '../rent.constant';
import { RentTrace } from './rent-trace.entity';

@Index('idx_rent_status_startTime', ['status', 'startTime'])
@Entity()
class Rent {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ default: 0, type: 'double precision' })
  points: number;

  @Index('idx_rent_userId')
  @Column({ nullable: true })
  userId: number;

  @Column({ nullable: true })
  bicycleId: number;

  @Column({ nullable: true })
  stationStartId: number;

  @Column({ nullable: true })
  stationEndId: number;

  @Column({ nullable: true })
  ticketId: number;

  @Column({ nullable: true })
  organizationId: number;

  @Column({ enum: PaymentStatus, default: PaymentStatus.UNPAID })
  paymentStatus: PaymentStatus;

  @Column({ nullable: true })
  startTime: Date;

  @Column({ nullable: true })
  returnTime: Date;

  @Column({ default: 0 })
  totalRentMinutes: number;

  @Column({ enum: RentStatus, default: RentStatus.PENDING_RENT })
  status: RentStatus;

  @Column({ nullable: true })
  updatedById: number;

  @Column({ default: false })
  unlock_success: boolean;

  @Column({ nullable: true })
  unlocked_at: Date;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn({ select: false })
  updatedAt: Date;

  @DeleteDateColumn({ nullable: true, select: false })
  deletedAt: Date;

  // ======relation=======
  @JoinColumn({ name: 'userId', referencedColumnName: 'id' })
  @ManyToOne(() => User, (u) => u.rent, {
    onDelete: 'CASCADE',
  })
  user: User;

  @JoinColumn({ name: 'bicycleId', referencedColumnName: 'id' })
  @ManyToOne(() => Bicycle, (b) => b.rent, {
    onDelete: 'NO ACTION',
  })
  bicycle: Bicycle;

  @JoinColumn({ name: 'stationStartId', referencedColumnName: 'id' })
  @ManyToOne(() => Station, {
    onDelete: 'NO ACTION',
  })
  stationStart: Station;

  @JoinColumn({ name: 'stationEndId', referencedColumnName: 'id' })
  @ManyToOne(() => Station, {
    onDelete: 'NO ACTION',
  })
  stationEnd: Station;

  /**
   * Ticket-flow redesign 2026-10-02 — nhiều chuyến có thể dùng CÙNG một
   * pass (vé DAY/BLOCK/MONTH không còn tiêu thụ per-ride): ManyToOne +
   * drop UNIQUE trên rent.ticketId (migration TicketMultiRide).
   */
  @JoinColumn({ name: 'ticketId', referencedColumnName: 'id' })
  @ManyToOne(() => TicketUser, { onDelete: 'NO ACTION' })
  ticket: TicketUser;

  @OneToOne(() => Rating, (r) => r.rent)
  rating: Rating;

  @OneToMany(() => Bill, (bill) => bill.rent)
  bill: Bill[];

  @OneToMany(() => Tracking, (tracking) => tracking.rent)
  tracking: Tracking[];

  @JoinColumn({ name: 'organizationId', referencedColumnName: 'id' })
  @ManyToOne(() => Organization, { onDelete: 'NO ACTION' })
  organization: Organization;

  @JoinColumn({ name: 'updatedById', referencedColumnName: 'id' })
  @ManyToOne(() => Admin, {
    onDelete: 'NO ACTION',
  })
  updatedBy: Admin;

  @OneToMany(() => RentTrace, (rt) => rt.rent)
  rentTrace: RentTrace[];
}

export default Rent;
