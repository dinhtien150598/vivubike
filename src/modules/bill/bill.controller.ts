import User from '@modules/user/entities/user.entity';
import { UserAuth } from '@common/decorators/user-auth.decorator';
import { Controller, Get, Param, Query, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { List } from '@common/utils/list-response';
import { I18n, I18nContext } from 'nestjs-i18n';
import { Response } from 'express';
import { GetAuthUser } from '@common/decorators/current-principal.decorator';
import { ReceiptService } from './receipt.service';
import { BillService } from './bill.service';
import Bill from './entities/bill.entity';
import { MyBillDto } from './dto/my-bill.dto';

@ApiTags('bill')
@Controller('bill')
export class BillController {
  constructor(
    private readonly billService: BillService,
    private readonly receiptService: ReceiptService,
  ) {}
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

  /**
   * Task 2.7 — biên lai PDF của chuyến đi. Path MỚI (:id/receipt) nên
   * không đụng frozen paths. @Res() handler bỏ qua TransformInterceptor
   * (Nest semantics) — body trả về là PDF nhị phân, không bọc envelope.
   */
  @UserAuth()
  @ApiOperation({
    summary:
      'Bien lai PDF cua chuyen di (chi chu hoa don, admin co route rieng)',
  })
  @Get(':id/receipt')
  async receipt(
    @Param('id') id: string,
    @GetAuthUser() user: User,
    @I18n() i18n: I18nContext,
    @Res() res: Response,
  ): Promise<void> {
    const pdf: Buffer = await this.receiptService.generateTripReceipt(
      +id,
      user,
      i18n.lang,
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="vivubike-receipt-${id}.pdf"`,
    );
    res.send(pdf);
  }
}
