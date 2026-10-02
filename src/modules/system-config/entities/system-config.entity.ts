import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { SYSTEM_CONFIG } from '@common/constants/system-config.constant';

@Entity()
export class SystemConfig {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ default: SYSTEM_CONFIG.minute_position_interval_scan_qr })
  minute_position_interval_scan_qr: number;

  @Column({ default: SYSTEM_CONFIG.second_position_interval_scan_qr })
  second_position_interval_scan_qr: number;

  @Column({ default: SYSTEM_CONFIG.second_position_interval_reting })
  second_position_interval_reting: number;

  @Column({ default: SYSTEM_CONFIG.second_position_interval_locked })
  second_position_interval_locked: number;

  @Column({ default: SYSTEM_CONFIG.minute_position_interval_endrent })
  minute_position_interval_endrent: number;

  @Column({ default: SYSTEM_CONFIG.second_position_interval_endrent })
  second_position_interval_endrent: number;

  @Column({ default: SYSTEM_CONFIG.block_distance_station })
  block_distance_station: number;

  @Column({ default: SYSTEM_CONFIG.minute_ready_use_lock })
  minute_ready_use_lock: number;

  @Column({ default: SYSTEM_CONFIG.heartbeat_timer })
  heartbeat_timer: number;

  @Column({ default: SYSTEM_CONFIG.block_distance_rent })
  block_distance_rent: number;

  @Column({ default: SYSTEM_CONFIG.block_distance_bicycle_and_station })
  block_distance_bicycle_and_station: number;

  @Column({ default: SYSTEM_CONFIG.block_distance_bicycle_in_station })
  block_distance_bicycle_in_station: number;

  @Column({ default: SYSTEM_CONFIG.second_resend_otp_phone })
  second_resend_otp_phone: number;

  @Column({ default: SYSTEM_CONFIG.minute_block_resend_otp_phone })
  minute_block_resend_otp_phone: number;

  @Column({ default: SYSTEM_CONFIG.count_wrong_otp })
  count_wrong_otp: number;

  @Column({ default: SYSTEM_CONFIG.minute_cancel_pending_rent })
  minute_cancel_pending_rent: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
