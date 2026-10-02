import Rent from '@modules/rent/entities/rent.entity';
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * RANGE-partitioned monthly by "createdAt" (roadmap 4.3). Postgres requires
 * the partition key inside every PK, so the PK is composite (id, createdAt):
 *
 * - id: still DB-generated through tracking_id_seq (DEFAULT nextval) —
 *   TypeORM omits increment-generated columns from INSERT exactly as it did
 *   with SERIAL. bigint hydrates as string in TypeORM 0.3.
 * - createdAt: PK column with DEFAULT now() — TypeORM renders DEFAULT for
 *   undefined values on INSERT, so writers never set it (the DB stamps it).
 */
@Index('idx_tracking_createdAt', ['createdAt'])
@Index('idx_tracking_rentId', ['rentId'])
@Entity()
class Tracking {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: string;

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

  /** Partition key; part of the composite PK (id, createdAt). */
  @PrimaryColumn({ type: 'timestamp', default: () => 'now()' })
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
