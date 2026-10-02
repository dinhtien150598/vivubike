import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import District from '../../district/entities/district.entity';

@Entity()
class Commune {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  code: string;

  @Column({ nullable: true })
  name: string;

  @Column({ nullable: true })
  districtCode: string;

  // ======relation========
  @JoinColumn({ name: 'districtCode', referencedColumnName: 'code' })
  @ManyToOne(() => District, (d) => d.commune, { onDelete: 'CASCADE' })
  district: District;
}

export default Commune;
