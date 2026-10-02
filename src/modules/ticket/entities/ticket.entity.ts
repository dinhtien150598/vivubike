import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { TicketType } from '../ticket.constant';
import TicketUser from './ticketUser.entity';

@Entity()
class Ticket {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ default: '' })
  description: string;

  @Column({ default: 0, type: 'double precision' })
  price: number;

  @Column({ default: 50 })
  minutesForOriginalPrice: number;

  @Column({ default: 0, type: 'double precision' })
  overTimePrice: number;

  @Column({ default: 5 })
  minutesForOverTimePrice: number;

  @Column()
  type: TicketType;

  @OneToMany(() => TicketUser, (ticket) => ticket.ticket)
  tickets: TicketUser[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

export default Ticket;
