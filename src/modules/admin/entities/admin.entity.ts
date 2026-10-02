import { Exclude } from 'class-transformer';
import Role from '@modules/admin/role/entities/role.entity';
import File from '@modules/file/entities/file.entity';
import { Status } from '@modules/user/user.constant';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity()
class Admin {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  username: string;

  @Column({ default: '' })
  email: string;

  // Nullable: a staff account may have no phone. Unique per-table —
  // an admin phone MAY equal a customer phone (separate namespaces).
  @Column({ nullable: true, unique: true })
  phone: string;

  @Column({ default: '' })
  fullName: string;

  @Exclude()
  @Column({ default: '', select: false })
  password: string;

  @Column({ enum: Status, default: Status.ACTIVE })
  status: Status;

  @Column({ nullable: true })
  lastLogin: Date;

  @Column({ nullable: true, unique: true })
  avatarId: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @DeleteDateColumn({ nullable: true })
  deletedAt: Date;

  // ======relation====
  @JoinColumn({ name: 'avatarId', referencedColumnName: 'id' })
  @OneToOne(() => File, { onDelete: 'SET NULL' })
  avatar: File;

  @ManyToMany(() => Role, (role) => role.admins)
  @JoinTable({
    name: 'admin_roles',
    joinColumn: { name: 'adminId', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'roleId', referencedColumnName: 'id' },
  })
  roles: Role[];
}

export default Admin;
