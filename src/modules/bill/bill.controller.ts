import User from '@modules/user/entities/user.entity';
import { UserAuth } from '@common/decorators/user-auth.decorator';
import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { List } from '@common/utils/list-response';
import { I18n, I18nContext } from 'nestjs-i18n';
import { GetAuthUser } from '@common/decorators/current-principal.decorator';
import { BillService } from './bill.service';
import Bill from './entities/bill.entity';
import { MyBillDto } from './dto/my-bill.dto';

@ApiTags('bill')
@Controller('bill')
export class BillController {
  constructor(private readonly billService: BillService) {}
  // =========User========
  @UserAuth()
  @ApiOperation({ summary: 'Get user transaction history' })
  @Get('myBill')
  myBill(
    @GetAuthUser() user: User,
    @Query() query: MyBillDto,
    @I18n() i18n: I18nContext,
  ): Promise<List<Bill>> {
    return this.billService.getMyBill(query, +user.id, i18n.lang);
  }
}
