import User from '@modules/user/entities/user.entity';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  ManyToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { v4 as uuid } from 'uuid';
import { CouponApplicable, CouponStatus } from '../coupon.constant';

@Entity()
class CouponTemplate {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  title: string;

  @Column({ default: '' })
  description: string;

  @Column({ unique: true, default: () => 'gen_random_uuid()' })
  code: string;

  @Column({ default: 0 })
  discount: number;

  @Column()
  startTime: Date;

  @Column()
  endTime: Date;

  @Column({ enum: CouponApplicable })
  applicable: CouponApplicable;

  @Column({ enum: CouponStatus })
  status: CouponStatus;

  @ManyToMany(() => User, (user) => user.couponTemplates, {
    onDelete: 'CASCADE',
  })
  users: User[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @DeleteDateColumn({ nullable: true })
  deletedAt: Date;
}

export default CouponTemplate;
