import User from '@modules/user/entities/user.entity';
import Admin from '@modules/admin/entities/admin.entity';
import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { NewsStatus } from '../news.constant';

@Entity()
class News {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  title: string;

  @Column({ default: '' })
  description: string;

  @Column({ default: '' })
  content: string;

  @Column({ enum: NewsStatus, default: NewsStatus.ACTIVE })
  status: NewsStatus;

  @ManyToOne(() => Admin)
  author: Admin;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

export default News;
