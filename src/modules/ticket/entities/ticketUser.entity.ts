import Rent from '@modules/rent/entities/rent.entity';
import User from '@modules/user/entities/user.entity';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { TicketStatus } from '../ticket.constant';
import Ticket from './ticket.entity';

@Entity()
class TicketUser {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ enum: TicketStatus, default: TicketStatus.NOT_USED })
  status: TicketStatus;

  @Column({ nullable: true })
  startTime: Date;

  @Column({ nullable: true })
  endTime: Date;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @Index('idx_ticketUser_userId')
  @Column({ nullable: true })
  userId: number;

  @Column({ nullable: true })
  ticketId: number;

  // ======relation====
  @JoinColumn({ name: 'userId', referencedColumnName: 'id' })
  @ManyToOne(() => User, (user) => user.tickets, { onDelete: 'CASCADE' })
  user: User;

  @JoinColumn({ name: 'ticketId', referencedColumnName: 'id' })
  @ManyToOne(() => Ticket, (ticket) => ticket.tickets, {
    onDelete: 'NO ACTION',
  })
  ticket: Ticket;

  @OneToOne(() => Rent, (rent) => rent.ticket, { onDelete: 'NO ACTION' })
  rent: Rent;
}

export default TicketUser;
