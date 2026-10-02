import User from '@modules/user/entities/user.entity';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinTable,
  ManyToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import NotificationTemplate from './notificationTemplate.entity';

@Entity()
class NotificationTopic {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ default: '' })
  description: string;

  @Column({ default: true })
  deleteable: boolean;

  @ManyToMany(() => User, (user) => user.topics, { onDelete: 'CASCADE' })
  users: User[];

  @ManyToMany(() => NotificationTemplate, (template) => template.topics, {
    onDelete: 'CASCADE',
  })
  @JoinTable({
    name: 'notification_templates_topics',
    joinColumn: { name: 'topicId', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'templateId', referencedColumnName: 'id' },
  })
  templates: NotificationTemplate[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

export default NotificationTopic;
