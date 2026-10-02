import Rent from '@modules/rent/entities/rent.entity';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

@Index('idx_tracking_createdAt', ['createdAt'])
@Entity()
class Tracking {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ default: null, type: 'double precision' })
  lat: number;

  @Column({ default: null, type: 'double precision' })
  long: number;

  @Column({ default: '' })
  address: string;

  @Column({ default: 0 })
  battery: number;

  @Column({ default: 0 })
  kilomets: number;

  @Column({ default: 0 })
  calories: number;

  @Column({ default: 0 })
  minutes: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @Column({ nullable: true })
  rentId: number;

  // === relation=======
  @JoinColumn({ name: 'rentId', referencedColumnName: 'id' })
  @ManyToOne(() => Rent, (rent) => rent.tracking, { onDelete: 'CASCADE' })
  rent: Rent;
}

export default Tracking;
