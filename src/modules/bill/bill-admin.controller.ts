import Admin from '@modules/admin/entities/admin.entity';
import { AdminAuth } from '@common/decorators/admin-auth.decorator';
import { GetAdmin } from '@common/decorators/current-principal.decorator';
import { BillApis } from '@common/constants/api.constant';
import { Body, Controller, Get, Param, Post, Query, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { List } from '@common/utils/list-response';
import { I18n, I18nContext } from 'nestjs-i18n';
import { Response } from 'express';
import { ReceiptService } from './receipt.service';
import { BillService } from './bill.service';
import { ListBillDto } from './dto/list-bill.dto';
import Bill from './entities/bill.entity';
import { ListBillByUserDto } from './dto/list-bill-by-user.dto';
import { MyBillDto } from './dto/my-bill.dto';
import { EvictUserPointDto } from './dto/evict-user-point.dto';

@ApiTags('admin/bills')
@Controller('admin/bills')
export class BillAdminController {
  constructor(
    private readonly billService: BillService,
    private readonly receiptService: ReceiptService,
  ) {}

  @AdminAuth(BillApis.ADD_BILL)
  @ApiOperation({
    summary: 'Thu hồi điểm của user',
  })
  @Post('evict-user-point')
  evictUserPoint(
    @GetAdmin() admin: Admin,
    @Body() payload: EvictUserPointDto,
    @I18n() i18n: I18nContext,
  ) {
    return this.billService.evictUserPoint(admin, payload, i18n.lang);
  }

  @AdminAuth(BillApis.VIEW_BILL)
  @ApiOperation({
    summary: 'List tất cả giao dịch của KH, role have permission VIEW_BILL',
  })
  @Get('')
  find(@Query() query: ListBillDto): Promise<List<Bill>> {
    return this.billService.find(query);
  }

  @AdminAuth(BillApis.VIEW_BILL)
  @ApiOperation({
    summary: 'Find a bill, role have permission VIEW_BILL',
  })
  @Get(':id')
  findOne(@Param('id') id: string, @I18n() i18n: I18nContext): Promise<Bill> {
    return this.billService.findOne(+id, i18n.lang);
  }

  /**
   * Task 2.7 — cùng route shape với user: biên lai PDF của chuyến đi,
   * không kiểm ownership (role VIEW_BILL).
   */
  @AdminAuth(BillApis.VIEW_BILL)
  @ApiOperation({
    summary: 'Bien lai PDF cua chuyen di, role have permission VIEW_BILL',
  })
  @Get(':id/receipt')
  async receipt(
    @Param('id') id: string,
    @I18n() i18n: I18nContext,
    @Res() res: Response,
  ): Promise<void> {
    const pdf: Buffer = await this.receiptService.generateTripReceiptForAdmin(
      +id,
      i18n.lang,
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="vivubike-receipt-${id}.pdf"`,
    );
    res.send(pdf);
  }

  @AdminAuth(BillApis.VIEW_BILL)
  @ApiOperation({
    summary: 'List giao dịch của 1 KH, role have permission VIEW_BILL',
  })
  @Get('by-user/:userId')
  findByUser(
    @Param('userId') userId: number,
    @Query() payload: ListBillByUserDto,
  ): Promise<List<Bill>> {
    return this.billService.findByUser(+userId, payload);
  }

  @AdminAuth(BillApis.VIEW_BILL)
  @ApiOperation({
    summary: 'Find user bill, role have permission VIEW_BILL',
  })
  @Get('users/:id')
  userBill(
    @Param('id') id: string,
    @Query() query: MyBillDto,
    @I18n() i18n: I18nContext,
  ): Promise<List<Bill>> {
    return this.billService.getMyBill(query, +id, i18n.lang);
  }
}
