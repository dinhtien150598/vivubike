import Bicycle from '@modules/bicycle/entities/bicycle.entity';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { v4 as uuid } from 'uuid';
import SIM from '@modules/admin/sim/entities/sim.entity';
import { RentTrace } from '../../rent/entities/rent-trace.entity';

@Entity()
class Lock {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, default: () => 'gen_random_uuid()' })
  code: string;

  @Column({ default: () => 'gen_random_uuid()', select: false })
  password: string;

  @Column({ default: () => 'gen_random_uuid()', unique: true })
  bluetoothMAC: string;

  @Column({ default: () => 'gen_random_uuid()', unique: true })
  IMEI: string;

  @Column({ default: 0 })
  battery: number;

  @Column({ default: false })
  isCharge: boolean;

  @Column({ default: true })
  isActive: boolean;

  @Column({ default: true })
  isLocked: boolean;

  @Column({ nullable: true })
  lastConnectedAt: Date;

  @Column({ nullable: true })
  lastLockedTime: Date;

  @Column({ nullable: true })
  lastTurnOnGps: Date;

  @Column({ default: 0, type: 'double precision' })
  lat: number;

  @Column({ default: 0, type: 'double precision' })
  long: number;

  @Column({ default: 100 })
  attempTurnOnGps: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @Column({ default: false })
  ready_use: boolean;

  @Column({ nullable: true })
  gsmsignal: number;

  @Column({ nullable: true })
  lastSignin: Date;

  @Column({ nullable: true })
  lastUnlockTime: Date;

  @Column({ default: false })
  isNewModel: boolean;

  @Column({ nullable: true })
  qrCodeImage: string;

  @Column({ nullable: true })
  bicycleId: number;

  @Column({ nullable: true })
  lastHeartbeatSent: Date;

  @Column({ nullable: true })
  lastPositionSent: Date;

  @Column({ nullable: true })
  lastLockStatusSent: Date;

  @Column({ nullable: true })
  lastBeaconSent: Date;

  // ========relation==========
  @OneToOne(() => SIM, (s) => s.lock)
  sim: SIM;

  @JoinColumn({ name: 'bicycleId' })
  @ManyToOne(() => Bicycle, (bicycle) => bicycle.locks, {
    nullable: true,
  })
  bicycle: Bicycle;

  @OneToMany(() => RentTrace, (rt) => rt.lock)
  rentTrace: RentTrace[];
}

export default Lock;
