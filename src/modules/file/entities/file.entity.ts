import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import ReportIncident from '../../report/entities/report-incident.entity';

@Entity()
class File {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  originalname: string;

  @Column()
  mimetype: string;

  @Column()
  size: number;

  @Column({ default: '' })
  key: string;

  @Column({ default: '' })
  url: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @DeleteDateColumn({ nullable: true })
  deletedAt: Date;

  // Informational only: the uploader's id, which may be a customer or
  // an admin — no FK since it spans two tables.
  @Column({ nullable: true })
  uploadedById: number;

  // ======relation====
  @ManyToOne(() => ReportIncident, (reportIncident) => reportIncident.images, {
    nullable: true,
  })
  reportIncident: ReportIncident;
}

export default File;
