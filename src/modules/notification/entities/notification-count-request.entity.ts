import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('notification_count_request')
class NotificationCountRequest {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ default: 0 })
  count_req_user_kyc: number;

  @Column({ default: 0 })
  count_req_user_report: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

export default NotificationCountRequest;
