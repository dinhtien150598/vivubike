import Bicycle from '@modules/bicycle/entities/bicycle.entity';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import Organization from '../../organization/entities/organization.entity';

@Entity()
class Station {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column()
  description: string;

  @Column({ default: 0, type: 'double precision' })
  lat: number;

  @Column({ default: 0, type: 'double precision' })
  long: number;

  @Column({ default: '' })
  address: string;

  @Column({ default: '' })
  searchAddress: string;

  @Column({ default: 0 })
  parking: number;

  @Column({ default: 0 })
  park_limit: number;

  @Column({ default: '06:00' })
  openTime: string;

  @Column({ default: '22:00' })
  closeTime: string;

  @Column({ default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @DeleteDateColumn({ nullable: true })
  deletedAt: Date;

  @Column({ nullable: true })
  organizationId: number;

  // =====relation========
  @OneToMany(() => Bicycle, (bicycle) => bicycle.station)
  bicycles: Bicycle[];

  @JoinColumn({ name: 'organizationId', referencedColumnName: 'id' })
  @ManyToOne(() => Organization, { onUpdate: 'CASCADE' })
  organization: Organization;
}

export default Station;
