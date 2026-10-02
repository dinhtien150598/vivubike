import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import Organization from '../../organization/entities/organization.entity';
import User from '../../user/entities/user.entity';

@Entity()
class Countries {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  code: string;

  @Column()
  name: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // ======relation========
  @OneToMany(() => User, (user) => user.country, { onUpdate: 'CASCADE' })
  users: User[];

  @OneToMany(() => Organization, (o) => o.country, {
    onUpdate: 'CASCADE',
  })
  organizations: Organization[];
}

export default Countries;
