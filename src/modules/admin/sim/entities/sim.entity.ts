import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import Lock from '@modules/lock/entities/lock.entity';

@Entity()
class SIM {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  phone: string;

  @Column({ nullable: true })
  sim_added_date: Date;

  @Column({ nullable: true })
  sim_expired_date: Date;

  @Column({ nullable: true })
  sim_package: string;

  @Column({ default: 0 })
  package_price: number;

  @Column({ nullable: true })
  package_register: Date;

  @Column({ nullable: true })
  package_expired: Date;

  @Column({ default: false })
  is_active: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @Column({ nullable: true })
  lockId: number;

  // =====relation========
  @JoinColumn({ name: 'lockId', referencedColumnName: 'id' })
  @OneToOne(() => Lock, (lock) => lock.sim, { onDelete: 'SET NULL' })
  lock: Lock;
}

export default SIM;
