import {
  Column,
  Entity,
  Index,
  PrimaryColumn,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * RANGE-partitioned monthly by "created_at" (roadmap 4.3). Postgres requires
 * the partition key inside every PK, so the PK is composite (id, created_at):
 *
 * - id: still DB-generated through log_id_seq (DEFAULT nextval) — TypeORM
 *   omits increment-generated columns from INSERT exactly as it did with
 *   SERIAL. bigint hydrates as string in TypeORM 0.3.
 * - created_at: PK column with DEFAULT now() — TypeORM renders DEFAULT for
 *   undefined values on INSERT, so writers never set it (the DB stamps it).
 */
@Index('idx_log_IMEI', ['IMEI'])
@Index('idx_log_protocol', ['protocol'])
@Index('idx_log_created_at', ['created_at'])
@Entity()
export class Log {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: string;

  @Column({ nullable: true })
  IMEI: string;

  @Column({
    type: 'jsonb',
  })
  log_message: any;

  @Column({ nullable: true })
  protocol: string;

  @Column({ nullable: true })
  isNewModel: boolean;

  /** Partition key; part of the composite PK (id, created_at). */
  @PrimaryColumn({ type: 'timestamp', default: () => 'now()' })
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
