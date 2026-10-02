import File from '@modules/file/entities/file.entity';
import {
  Display,
  Status,
  PaymentType,
  MerchantType,
} from './../payment.constant';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity()
class PaymentMethod {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ enum: Object.values(PaymentType), default: PaymentType.VTC_PAY })
  paymentType: PaymentType;

  @Column({ default: '' })
  method: string;

  @Column({ nullable: true })
  intergratedID: number;

  @Column({ nullable: true })
  receiverAccount: string;

  @Column({ enum: MerchantType, default: MerchantType.WEBSITE })
  merchantType: MerchantType;

  @Column({ default: '' })
  description: string;

  @Column({ default: Display.ON })
  display: Display;

  @Column({ default: Status.ACTIVE })
  status: Status;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @DeleteDateColumn({ nullable: true })
  deletedAt: Date;

  // =======relation=======
  @JoinColumn()
  @OneToOne(() => File, { nullable: true })
  image: File;
}

export default PaymentMethod;
