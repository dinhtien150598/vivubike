import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import Organization from '../../organization/entities/organization.entity';
import Commune from '../../commune/entities/commune.entity';

@Entity()
class District {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  code: string;

  @Column({ nullable: true })
  name: string;

  @Column({ nullable: true })
  organizationId: string;

  // ======relation========
  @JoinColumn({ name: 'organizationId', referencedColumnName: 'code' })
  @ManyToOne(() => Organization, (o) => o.district, { onDelete: 'CASCADE' })
  organization: Organization;

  @OneToMany(() => Commune, (commune) => commune.district, {
    onUpdate: 'CASCADE',
  })
  commune: Commune[];
}

export default District;
