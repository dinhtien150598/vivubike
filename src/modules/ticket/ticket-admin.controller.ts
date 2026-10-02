import { AdminAuth } from '@common/decorators/admin-auth.decorator';
import { TicketApis } from '@common/constants/api.constant';
import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { I18n, I18nContext } from 'nestjs-i18n';
import { UpdateTicketDto } from './dto/update-ticket.dto';
import Ticket from './entities/ticket.entity';
import { TicketService } from './ticket.service';

@ApiTags('admin/tickets')
@Controller('admin/tickets')
export class TicketAdminController {
  constructor(private readonly ticketService: TicketService) {}

  @AdminAuth(TicketApis.VIEW_TICKET)
  @ApiOperation({
    summary: 'Find a ticket, role ADMIN or role have permission EDIT_TICKET',
  })
  @Get(':id')
  findOne(@Param('id') id: string, @I18n() i18n: I18nContext): Promise<Ticket> {
    return this.ticketService.findOne(+id, i18n.lang);
  }

  @AdminAuth(TicketApis.EDIT_TICKET)
  @ApiOperation({
    summary: 'Update a ticket, role ADMIN or role have permission EDIT_TICKET',
  })
  @Put(':id')
  update(
    @Param('id') id: string,
    @Body() updateTicketDto: UpdateTicketDto,
    @I18n() i18n: I18nContext,
  ): Promise<Ticket> {
    return this.ticketService.update(+id, updateTicketDto, i18n.lang);
  }
}
