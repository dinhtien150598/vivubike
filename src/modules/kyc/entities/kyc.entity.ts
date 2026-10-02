import File from '@modules/file/entities/file.entity';
import User from '@modules/user/entities/user.entity';
import Admin from '@modules/admin/entities/admin.entity';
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
import { KycType, StatusKyc } from '../kyc.constant';
import { Gender } from '../../user/user.constant';

@Entity()
class Kyc {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ default: '' })
  fullName: string;

  @Column({ default: '' })
  dateOfBirth: string;

  @Column({ default: '' })
  address: string;

  @Column({ default: 'Viet Nam' })
  countryName: string;

  @Column({ default: 'VN' })
  countryCode: string;

  @Column({ enum: Gender, default: Gender.MALE })
  gender: Gender;

  @Column({ default: false })
  isVerified: boolean;

  @Column({ default: '' })
  identificationCode: string;

  @Column({ enum: StatusKyc, default: StatusKyc.PENDING })
  status: StatusKyc;

  @Column({ enum: KycType, default: KycType.IDENTIFY_CARD })
  kycType: KycType;

  @Column({ nullable: true })
  frontPhotoId: number;

  @Column({ nullable: true })
  backPhotoId: number;

  @Column({ default: null })
  verifiedAt: Date;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @DeleteDateColumn({ nullable: true })
  deletedAt: Date;

  @Column({ nullable: true })
  userId: number;

  @Column({ nullable: true })
  updatedById: number;

  // =======relation==========
  @JoinColumn({ name: 'frontPhotoId', referencedColumnName: 'id' })
  @OneToOne(() => File)
  frontPhoto: File;

  @JoinColumn({ name: 'backPhotoId', referencedColumnName: 'id' })
  @OneToOne(() => File)
  backPhoto: File;

  @JoinColumn({ name: 'userId', referencedColumnName: 'id' })
  @ManyToOne(() => User, (user) => user.kyc, { onDelete: 'CASCADE' })
  user: User;

  @JoinColumn({ name: 'updatedById', referencedColumnName: 'id' })
  @ManyToOne(() => Admin, { nullable: true, onDelete: 'CASCADE' })
  updatedBy: Admin;
}

export default Kyc;
