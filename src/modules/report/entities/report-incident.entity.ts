import { SolveStatus } from './../report.constant';
import User from '@modules/user/entities/user.entity';
import File from '@modules/file/entities/file.entity';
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

@Entity()
class ReportIncident {
  @PrimaryGeneratedColumn()
  id: number;

  @JoinColumn()
  @ManyToOne(() => Bicycle, { eager: true })
  bicycle: Bicycle;

  @Column('text', { array: true, default: [] })
  issueType: string[];

  @Column({ default: '' })
  description: string;

  @OneToMany(() => File, (file) => file.reportIncident, {
    nullable: true,
    eager: true,
  })
  images: File[];

  @JoinColumn()
  @ManyToOne(() => User, { eager: true, onDelete: 'CASCADE' })
  user: User;

  @Column({ default: SolveStatus.UNRESOLVED })
  status: SolveStatus;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @DeleteDateColumn({ default: null })
  deletedAt: Date;
}

export default ReportIncident;
