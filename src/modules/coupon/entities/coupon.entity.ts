import User from '@modules/user/entities/user.entity';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { CouponUserStatus } from '../coupon.constant';

@Entity()
class Coupon {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  title: string;

  @Column({ default: '' })
  description: string;

  @Column()
  code: string;

  @Column({ default: 0 })
  discount: number;

  @Column()
  startTime: Date;

  @Column()
  endTime: Date;

  @Column({ enum: CouponUserStatus, default: CouponUserStatus.NOT_USED })
  status: CouponUserStatus;

  @ManyToOne(() => User)
  user: User;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @DeleteDateColumn({ nullable: true })
  deletedAt: Date;
}

export default Coupon;
