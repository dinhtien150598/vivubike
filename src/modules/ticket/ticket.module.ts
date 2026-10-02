import { UserModule } from '@modules/user/user.module';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import Ticket from './entities/ticket.entity';
import TicketUser from './entities/ticketUser.entity';
import { TicketController } from './ticket.controller';
import { TicketAdminController } from './ticket-admin.controller';
import { TicketService } from './ticket.service';

@Module({
  imports: [TypeOrmModule.forFeature([Ticket, TicketUser]), UserModule],
  controllers: [TicketController, TicketAdminController],
  providers: [TicketService],
  exports: [TicketService],
})
export class TicketModule {}
