import Bill from '@modules/bill/entities/bill.entity';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { PaymentStatus } from '../payment.constant';
import PaymentMethod from './paymentMethod.entity';
import { v4 as uuid } from 'uuid';

@Entity()
class Payment {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, default: () => 'gen_random_uuid()' })
  referenceNumber: string;

  @Column({ default: null, nullable: true })
  message: string;

  @Column({ default: null, nullable: true })
  transactionID: string;

  @Column({ enum: PaymentStatus, default: PaymentStatus.PENDING })
  status: PaymentStatus;

  @Column({
    type: 'jsonb',
    nullable: true,
  })
  order_payload?: any;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @Column({ nullable: true })
  paymentMethodId: number;

  @Column({ nullable: true })
  log_request: string;

  // ==========relation========
  @OneToOne(() => Bill, (bill) => bill.payment, {
    onDelete: 'CASCADE',
  })
  bill: Bill;

  @JoinColumn({ name: 'paymentMethodId', referencedColumnName: 'id' })
  @ManyToOne(() => PaymentMethod, { onUpdate: 'CASCADE' })
  paymentMethod: PaymentMethod;
}

export default Payment;
