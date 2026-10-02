import File from '@modules/file/entities/file.entity';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import Bill from '../../bill/entities/bill.entity';
import Payment from './payment.entity';

@Entity()
class PaymentEvict {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ nullable: true })
  billId: number;

  @Column({ nullable: true })
  paymentId: number;

  @Column({ nullable: true })
  fileId: number;

  @Column({ default: null })
  description: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // =======relation=======
  @JoinColumn({ name: 'fileId', referencedColumnName: 'id' })
  @OneToOne(() => File, { onUpdate: 'CASCADE' })
  file: File;

  @JoinColumn({ name: 'billId', referencedColumnName: 'id' })
  @OneToOne(() => Bill, (b) => b.paymentEvict, {
    onDelete: 'CASCADE',
  })
  bill: Bill;

  @JoinColumn({ name: 'paymentId', referencedColumnName: 'id' })
  @OneToOne(() => Payment, { onUpdate: 'CASCADE' })
  payment: Payment;
}

export default PaymentEvict;
