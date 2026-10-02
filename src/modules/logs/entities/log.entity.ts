import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Index,
  UpdateDateColumn,
} from 'typeorm';

@Entity()
export class Log {
  @PrimaryGeneratedColumn()
  id: number;

  @Index('idx_log_IMEI')
  @Column({ nullable: true })
  IMEI: string;

  @Column({
    type: 'jsonb',
  })
  log_message: any;

  @Index('idx_log_protocol')
  @Column({ nullable: true })
  protocol: string;

  @Column({ nullable: true })
  isNewModel: boolean;

  // @Index()
  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
