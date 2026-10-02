import Lock from '@modules/lock/entities/lock.entity';
import Rent from '@modules/rent/entities/rent.entity';
import Station from '@modules/station/entities/station.entity';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { BicycleState, Status } from '../bicycle.constants';
import { RentTrace } from '../../rent/entities/rent-trace.entity';

@Entity()
class Bicycle {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ nullable: true })
  description: string;

  @Index('idx_bicycle_licensePlate')
  @Column({ unique: true })
  licensePlate: string;

  @Column({ default: Status.LOCKED, enum: Status })
  status: Status;

  @Column({ default: true })
  isActive: boolean;

  // Nhãn hiệu xe
  @Column({ nullable: true })
  vendor: string;

  // Màu sắc
  @Column({ nullable: true })
  color: string;

  // thời gian sản xuất
  @Column({ nullable: true })
  productionDate: Date;

  // thời gian đưa vào sử dụng
  @Column({ nullable: true })
  dateOfUse: Date;

  // thời gian bảo dưỡng
  @Column({ nullable: true })
  dateOfMaintain: Date;

  // trạng thái xe: kho, sử dụng, lỗi chờ sửa
  @Column({ enum: BicycleState, default: BicycleState.STORAGE })
  state: BicycleState;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn({ select: false })
  updatedAt: Date;

  @DeleteDateColumn({ nullable: true, select: false })
  deletedAt: Date;

  @Column({ nullable: true })
  stationId: number;

  // =====relation========
  @JoinColumn({ name: 'stationId' })
  @ManyToOne(() => Station, (station) => station.bicycles, {
    onDelete: 'SET NULL',
  })
  station: Station;

  @OneToMany(() => Lock, (lock) => lock.bicycle)
  locks: Lock[];

  @OneToMany(() => Rent, (r) => r.bicycle)
  rent: Rent[];

  @OneToMany(() => RentTrace, (rt) => rt.bicycle)
  rentTrace: RentTrace[];
}

export default Bicycle;
