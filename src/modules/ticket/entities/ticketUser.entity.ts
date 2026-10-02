import Rent from '@modules/rent/entities/rent.entity';
import User from '@modules/user/entities/user.entity';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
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

  /**
   * Số điểm THỰC tế đã trừ khi kích hoạt vé này (BLOCK: sau coupon
   * giảm giá). null = không có lần tính phí per-rent (vé DAY mua trước).
   * Cancel/refund phải hoàn theo giá trị này, không theo ticket.price.
   */
  @Column({ nullable: true })
  paidPrice: number;

  // ======relation====
  @JoinColumn({ name: 'userId', referencedColumnName: 'id' })
  @ManyToOne(() => User, (user) => user.tickets, { onDelete: 'CASCADE' })
  user: User;

  @JoinColumn({ name: 'ticketId', referencedColumnName: 'id' })
  @ManyToOne(() => Ticket, (ticket) => ticket.tickets, {
    onDelete: 'NO ACTION',
  })
  ticket: Ticket;

  /**
   * Ticket-flow redesign 2026-10-02 — một pass dùng cho NHIỀU chuyến
   * (unlimited unlocks trong cửa sổ hiệu lực): quan hệ Rent là 1-n
   * (UNIQUE trên rent.ticketId đã drop trong migration TicketMultiRide).
   */
  @OneToMany(() => Rent, (rent) => rent.ticket)
  rent: Rent[];
}

export default TicketUser;
