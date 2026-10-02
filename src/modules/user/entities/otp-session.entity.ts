import { Exclude } from 'class-transformer';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import User from './user.entity';

@Entity()
class OtpSession {
  @PrimaryGeneratedColumn()
  id: number;

  @Exclude()
  @Column()
  code: string;

  @Column()
  userId: number;

  @Column({ default: false })
  isVerified: boolean;

  @Column()
  expiredTime: Date;

  @Column()
  timeSent: Date;

  @Column({ default: 0 })
  wrongCount: number;

  @Column()
  type: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // relation
  @JoinColumn({ name: 'userId', referencedColumnName: 'id' })
  @ManyToOne(() => User, (u) => u.otp_session, { onDelete: 'CASCADE' })
  user: User;
}

export default OtpSession;
