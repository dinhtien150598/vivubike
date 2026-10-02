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
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import Payment from '../../payment/entities/payment.entity';
import PaymentEvict from '../../payment/entities/paymentEvict.entity';
import Rent from '../../rent/entities/rent.entity';
import { BillAction, BillType, TransactionType } from '../bill.constant';

@Entity()
class Bill {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'double precision', default: 0 })
  amount: number;

  @Column({ type: 'double precision', default: 0 })
  points: number;

  @Column({ type: 'double precision', default: 0 })
  pointsAfterChange: number;

  @Column({ type: 'double precision', default: 0 })
  promotionPoints: number;

  @Column({ type: 'double precision', default: 0 })
  promotionPointsAfterChange: number;

  @Column({ type: 'double precision', default: 0 })
  debtPoint: number;

  @Column({ type: 'double precision', default: 0 })
  debtPointAfterChange: number;

  @Column({ type: 'double precision', default: 0 })
  ticket_price: number;

  @Column({ enum: BillAction })
  action: BillAction;

  @Column({ enum: BillType, default: BillType.BALANCE })
  type: BillType;

  @Index('idx_bill_userId')
  @Column({ nullable: true })
  userId: number;

  @Index('idx_bill_userShareId')
  @Column({ nullable: true })
  userShareId: number;

  @Index('idx_bill_userReceiverId')
  @Column({ nullable: true })
  userReceiverId: number;

  @Column({ nullable: true })
  payment_id: number;

  @Column({ nullable: true })
  description: string;

  @Column({ enum: TransactionType, nullable: true })
  transactionType: TransactionType;

  @Column({ nullable: true })
  rentId: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn({ select: false })
  updatedAt: Date;

  @DeleteDateColumn({ nullable: true, select: false })
  deletedAt: Date;

  @Column({ nullable: true })
  createdById: number;

  //========= relation===========
  @JoinColumn({ name: 'userId', referencedColumnName: 'id' })
  @ManyToOne(() => User, (u) => u.bill, {
    onDelete: 'CASCADE',
  })
  user: User;

  @JoinColumn({ name: 'userShareId', referencedColumnName: 'id' })
  @ManyToOne(() => User, (u) => u.billShare, { onUpdate: 'CASCADE' })
  userShare: User;

  @JoinColumn({ name: 'userReceiverId', referencedColumnName: 'id' })
  @ManyToOne(() => User, (u) => u.billReceiver, { onUpdate: 'CASCADE' })
  userReceiver: User;

  @JoinColumn({ name: 'payment_id', referencedColumnName: 'id' })
  @OneToOne(() => Payment, (payment) => payment.bill)
  payment: Payment;

  @JoinColumn()
  @ManyToOne(() => Rent, (rent) => rent.bill, { onDelete: 'CASCADE' })
  rent: Rent;

  @OneToOne(() => PaymentEvict, (pe) => pe.bill, { onUpdate: 'CASCADE' })
  paymentEvict: PaymentEvict;

  @JoinColumn({ name: 'createdById', referencedColumnName: 'id' })
  @ManyToOne(() => Admin, {
    onDelete: 'CASCADE',
  })
  createdBy: Admin;
}

export default Bill;
