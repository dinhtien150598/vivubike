import Rent from '@modules/rent/entities/rent.entity';
import User from '@modules/user/entities/user.entity';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity()
class Rating {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ nullable: true })
  userId: number;

  @Column({ default: 5 })
  rating: number;

  @Column({ nullable: true })
  message: string;

  @Column({ nullable: true })
  rentId: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @DeleteDateColumn({ nullable: true })
  deletedAt: Date;

  // ======relation======
  @JoinColumn({ name: 'userId', referencedColumnName: 'id' })
  @ManyToOne(() => User, (user) => user.ratings, { onDelete: 'CASCADE' })
  user: User;

  @JoinColumn({ name: 'rentId', referencedColumnName: 'id' })
  @OneToOne(() => Rent, { onDelete: 'CASCADE' })
  rent: Rent;
}

export default Rating;
