import { UserAuth } from '@common/decorators/user-auth.decorator';
import { GetAuthUser } from '@common/decorators/current-principal.decorator';
import User from '@modules/user/entities/user.entity';
import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { List } from '@common/utils/list-response';
import { I18n, I18nContext } from 'nestjs-i18n';
import { BuyTicketDto } from './dto/buy-ticket.dto';
import { MyTicketDto } from './dto/my-ticket.dto';
import Ticket from './entities/ticket.entity';
import TicketUser from './entities/ticketUser.entity';
import { TicketService } from './ticket.service';

@ApiTags('ticket')
@Controller('ticket')
export class TicketController {
  constructor(private readonly ticketService: TicketService) {}

  @ApiOperation({ summary: 'Find all tickets' })
  @Get()
  findAll(): Promise<List<Ticket>> {
    return this.ticketService.find();
  }

  @UserAuth()
  @ApiOperation({
    summary: 'My ticket has been bought',
  })
  @Get('my')
  myTicket(
    @Query() myTicketDto: MyTicketDto,
    @GetAuthUser() user: User,
  ): Promise<List<TicketUser>> {
    return this.ticketService.myTicket(myTicketDto, user);
  }

  /**
   * Ticket User
   */

  @UserAuth()
  @ApiOperation({
    summary:
      'Mua vé (ticketType: DAY mặc định | MONTH — vé tháng 30 ngày, quantity = 1)',
  })
  @Post('buy')
  buyTicket(
    @Body() buyTicketDto: BuyTicketDto,
    @GetAuthUser() user: User,
    @I18n() i18n: I18nContext,
  ): Promise<TicketUser[]> {
    return this.ticketService.buyTicket(buyTicketDto, user, i18n.lang);
  }
}
