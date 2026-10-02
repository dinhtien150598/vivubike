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
import { StateRentTrace, StatusRentTrace } from '../rent.constant';
import Rent from './rent.entity';
import User from '../../user/entities/user.entity';
import Bicycle from '../../bicycle/entities/bicycle.entity';
import Lock from '../../lock/entities/lock.entity';

@Entity({
  name: 'rent-trace',
})
export class RentTrace {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ nullable: true })
  user_id: number;

  @Column({ default: null, nullable: true })
  bicycle_id: number;

  @Column({ default: null, nullable: true })
  lock_id: number;

  @Index('idx_renttrace_IMEI')
  @Column({ default: '' })
  IMEI: string;

  @Column({ nullable: true })
  rent_id: number;

  @Column({ type: 'double precision', nullable: true })
  lat_user: number;

  @Column({ type: 'double precision', nullable: true })
  long_user: number;

  @Column({ type: 'double precision', nullable: true })
  lat_lock: number;

  @Column({ type: 'double precision', nullable: true })
  long_lock: number;

  @Column({ enum: StateRentTrace, nullable: true })
  state: StateRentTrace;

  @Column({ enum: StatusRentTrace, default: StatusRentTrace.IN_PROGESS })
  status: StatusRentTrace;

  @Column({ nullable: true })
  is_unlocked: boolean;

  @Column({ nullable: true })
  message: string;

  @Column({ type: 'double precision', nullable: true })
  distance: number;

  @Column({ type: 'double precision', nullable: true })
  distance_bicycle_station: number;

  @Column({ type: 'double precision', nullable: true })
  distance_user_bicycle: number;

  @Column({ nullable: true })
  start_time: Date;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;

  // ====relation============
  @JoinColumn({ name: 'rent_id', referencedColumnName: 'id' })
  @ManyToOne(() => Rent, (r) => r.rentTrace, {
    onDelete: 'CASCADE',
    nullable: true,
  })
  rent: Rent;

  @JoinColumn({ name: 'user_id', referencedColumnName: 'id' })
  @ManyToOne(() => User, (u) => u.rentTrace, {
    onDelete: 'CASCADE',
  })
  user: User;

  @JoinColumn({ name: 'bicycle_id', referencedColumnName: 'id' })
  @ManyToOne(() => Bicycle, (b) => b.rentTrace, {
    onDelete: 'CASCADE',
  })
  bicycle: Bicycle;

  @JoinColumn({ name: 'lock_id', referencedColumnName: 'id' })
  @ManyToOne(() => Lock, (l) => l.rentTrace, {
    onDelete: 'CASCADE',
  })
  lock: Lock;
}
