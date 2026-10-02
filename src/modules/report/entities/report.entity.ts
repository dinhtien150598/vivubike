import Rent from '@modules/rent/entities/rent.entity';
import User from '@modules/user/entities/user.entity';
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

@Entity()
class Report {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ default: 0 })
  overTime: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @Column({ nullable: true })
  rentId: number;

  // ===relation=========
  @JoinColumn({ name: 'rentId', referencedColumnName: 'id' })
  @OneToOne(() => Rent)
  rent: Rent;

  @ManyToOne(() => User, (u) => u.reports, { onDelete: 'CASCADE' })
  user: User;
}

export default Report;
