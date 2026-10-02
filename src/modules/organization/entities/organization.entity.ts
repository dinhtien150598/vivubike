import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToMany,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import User from '../../user/entities/user.entity';
import District from '../../district/entities/district.entity';
import Countries from '../../countries/entities/countries.entity';

@Entity()
class Organization {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  code: string;

  @Column({ default: null, type: 'double precision' })
  lat: number;

  @Column({ default: null, type: 'double precision' })
  long: number;

  @Column()
  name: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @Column({ nullable: true })
  countryCode: string;

  // ======relation========
  @ManyToMany(() => User, (user) => user.organizations, { onDelete: 'CASCADE' })
  users: User[];

  @OneToMany(() => District, (district) => district.organization, {
    onUpdate: 'CASCADE',
  })
  district: District[];

  @JoinColumn({ name: 'countryCode', referencedColumnName: 'code' })
  @ManyToOne(() => Countries, (c) => c.organizations, { onDelete: 'CASCADE' })
  country: Countries;
}

export default Organization;
