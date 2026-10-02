import { Exclude } from 'class-transformer';
import CouponTemplate from '@modules/coupon/entities/couponTemplate.entity';
import Device from '@modules/device/entities/device.entity';
import File from '@modules/file/entities/file.entity';
import Kyc from '@modules/kyc/entities/kyc.entity';
import Notification from '@modules/notification/entities/notification.entity';
import NotificationTemplate from '@modules/notification/entities/notificationTemplate.entity';
import NotificationTopic from '@modules/notification/entities/notificationTopic.entity';
import Rating from '@modules/rating/entities/rating.entity';
import Rent from '@modules/rent/entities/rent.entity';
import Role from '@modules/admin/role/entities/role.entity';
import TicketUser from '@modules/ticket/entities/ticketUser.entity';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Gender, Status } from '../user.constant';
import Organization from '../../organization/entities/organization.entity';
import Countries from '../../countries/entities/countries.entity';
import Bill from '../../bill/entities/bill.entity';
import { RentTrace } from '../../rent/entities/rent-trace.entity';
import OtpSession from './otp-session.entity';
import Report from '../../report/entities/report.entity';

@Entity()
class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  phone: string;

  @Column({ nullable: true, unique: true })
  username: string;

  @Column({ default: '' })
  email: string;

  @Column({ default: '' })
  fullName: string;

  @Column({ default: 0, type: 'double precision' })
  points: number;

  @Column({ default: 0, type: 'double precision' })
  promotionPoints: number;

  @Column({ default: 0, type: 'double precision' })
  debtPoints: number;

  @Column({ nullable: true })
  dateOfBirth: string;

  @Column({ enum: Gender, default: Gender.MALE })
  gender: Gender;

  @Exclude()
  @Column({ default: '', select: false })
  password: string;

  @Column({ nullable: true })
  referralCode: string;

  @Column({ nullable: true })
  identificationCode: string;

  @Column({ default: '' })
  address: string;

  @Column({ enum: Status, default: Status.ACTIVE })
  status: Status;

  @Column({ nullable: true })
  lastLogin: Date;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @DeleteDateColumn({ nullable: true })
  deletedAt: Date;

  @Column({ nullable: true })
  avatarId: number;

  @Column({ nullable: true })
  createdById: number;

  /**
   * Roadmap 2.4 — id của người giới thiệu (referrer). Set một lần duy nhất
   * qua POST /referral/apply trước chuyến đi COMPLETED đầu tiên; khi
   * chuyến đầu hoàn thành, referrer nhận thưởng (Bill REFERRAL_REWARD).
   */
  @Index('idx_user_referredById')
  @Column({ nullable: true })
  referredById: number;

  @Column({ nullable: true })
  countryCode: string;

  @Column({ default: false })
  isVerifyPhone: boolean;

  @Column({ default: false })
  isVerifyKyc: boolean;

  // ========relation==========
  @JoinColumn({ name: 'avatarId', referencedColumnName: 'id' })
  @OneToOne(() => File)
  avatar: File;

  @OneToMany(() => Kyc, (kyc) => kyc.user)
  kyc: Kyc[];

  @OneToMany(() => Notification, (notification) => notification.user)
  notifications: Notification[];

  @OneToMany(() => Device, (device) => device.user)
  devices: Device[];

  @OneToMany(() => TicketUser, (ticket) => ticket.user)
  tickets: TicketUser[];

  @JoinColumn({ name: 'countryCode', referencedColumnName: 'code' })
  @ManyToOne(() => Countries, (c) => c.users, { onUpdate: 'CASCADE' })
  country: Countries;

  // Roadmap 2.4 — self-FK: người giới thiệu (referrer). Phải khớp
  // migration UserReferral (constraint name + ON DELETE SET NULL).
  @JoinColumn({ name: 'referredById' })
  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  referredBy: User;

  @ManyToMany(() => Organization, (o) => o.users, { cascade: true })
  @JoinTable({
    name: 'user_organization',
    joinColumn: { name: 'userId', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'organizationId', referencedColumnName: 'id' },
  })
  organizations: Organization[];

  @ManyToMany(() => NotificationTopic, (topic) => topic.users, {
    cascade: true,
  })
  @JoinTable({
    name: 'notification_users_topics',
    joinColumn: { name: 'userId', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'topicId', referencedColumnName: 'id' },
  })
  topics: NotificationTopic[];

  @ManyToMany(() => NotificationTemplate, (template) => template.users, {
    cascade: true,
  })
  @JoinTable({
    name: 'notification_users_templates',
    joinColumn: { name: 'userId', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'templateId', referencedColumnName: 'id' },
  })
  templates: NotificationTemplate[];

  @ManyToMany(() => CouponTemplate, (coupon) => coupon.users, {
    cascade: true,
  })
  @JoinTable({
    name: 'coupon_users_templates',
    joinColumn: { name: 'userId', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'templateId', referencedColumnName: 'id' },
  })
  couponTemplates: CouponTemplate[];

  @OneToMany(() => Rating, (rating) => rating.user)
  ratings: Rating[];

  @OneToMany(() => Bill, (b) => b.user)
  bill: Bill[];

  @OneToMany(() => Bill, (b) => b.userShare, { onUpdate: 'CASCADE' })
  billShare: Bill[];

  @OneToMany(() => Bill, (b) => b.userReceiver, { onUpdate: 'CASCADE' })
  billReceiver: Bill[];

  @OneToMany(() => Rent, (r) => r.user)
  rent: Rent[];

  @OneToMany(() => RentTrace, (rt) => rt.user)
  rentTrace: RentTrace[];

  @OneToMany(() => OtpSession, (otp) => otp.user)
  otp_session: OtpSession[];

  @OneToMany(() => Report, (r) => r.user)
  reports: Report[];
}

export default User;
