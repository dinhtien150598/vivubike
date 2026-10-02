import { AdminAuth } from '@common/decorators/admin-auth.decorator';
import { GetAdmin } from '@common/decorators/current-principal.decorator';
import { PaymentMethodApis } from '@common/constants/api.constant';
import Admin from '@modules/admin/entities/admin.entity';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { List } from '@common/utils/list-response';
import { PaginatedEnvelopeDto } from '@common/utils/swagger-envelope.dto';
import { I18n, I18nContext } from 'nestjs-i18n';
import { UpdateResult, DeleteResult } from 'typeorm';
import { UpdatePaymentMethodDto } from './dto/update-payment-method.dto';
import { ListPaymentMethodDto } from './dto/list-payment-method.dto';
import { CreatePaymentMethodDto } from './dto/create-payment-method.dto';
import PaymentMethod from './entities/paymentMethod.entity';
import { PaymentService } from './payment.service';
import { ListDepositPointDto } from './dto/list-deposit-point.dto';
import { TogglePaymentStatusDto } from './dto/toggle-payment-status.dto';
import { AdminRefundPaymentDto } from './dto/admin-refund-payment.dto';

@ApiTags('admin/payment')
@Controller('admin')
export class PaymentAdminController {
  constructor(private readonly paymentService: PaymentService) {}

  // ========payment method===========
  @ApiOperation({
    summary:
      'Create payment method, role ADMIN or role have permission ADD_PAYMENT_METHOD',
  })
  @AdminAuth(PaymentMethodApis.ADD_PAYMENT_METHOD)
  @Post('payment-methods')
  createMethod(
    @Body() createPaymentMethodDto: CreatePaymentMethodDto,
    @I18n() i18n: I18nContext,
  ): Promise<PaymentMethod> {
    return this.paymentService.createPaymentMethod(
      createPaymentMethodDto,
      i18n.lang,
    );
  }

  @ApiOperation({
    summary: 'Get all payment method',
  })
  @ApiOkResponse({ type: PaginatedEnvelopeDto(PaymentMethod) })
  @AdminAuth(PaymentMethodApis.VIEW_PAYMENT_METHOD)
  @Get('payment-methods')
  findPaymentMethod(
    @Query() query: ListPaymentMethodDto,
  ): Promise<List<PaymentMethod>> {
    return this.paymentService.findPaymentMethod(query);
  }

  @ApiOperation({
    summary: 'Find one payment method',
  })
  @AdminAuth(PaymentMethodApis.VIEW_PAYMENT_METHOD)
  @Get('payment-methods/:id')
  findOne(
    @Param('id') id: string,
    @I18n() i18n: I18nContext,
  ): Promise<PaymentMethod> {
    return this.paymentService.findOnePaymentMethod(+id, i18n.lang);
  }

  @AdminAuth(PaymentMethodApis.EDIT_PAYMENT_METHOD)
  @ApiOperation({
    summary:
      'Update payment method, role ADMIN or role have permission EDIT_PAYMENT_METHOD',
  })
  @Put('payment-methods/:id')
  update(
    @Param('id') id: string,
    @Body() updatePaymentMethodDto: UpdatePaymentMethodDto,
    @I18n() i18n: I18nContext,
  ): Promise<UpdateResult> {
    return this.paymentService.updatePaymentMethod(
      +id,
      updatePaymentMethodDto,
      i18n.lang,
    );
  }

  @AdminAuth(PaymentMethodApis.DELETE_PAYMENT_METHOD)
  @ApiOperation({
    summary:
      'Delete payment method, role ADMIN or role have permission DELETE_PAYMENT_METHOD',
  })
  @Delete('payment-methods/:id')
  remove(
    @Param('id') id: string,
    @I18n() i18n: I18nContext,
  ): Promise<DeleteResult> {
    return this.paymentService.remove(+id, i18n.lang);
  }

  // ADMIN :::
  @ApiOperation({
    summary: 'List all payment deposit point',
  })
  @AdminAuth(PaymentMethodApis.VIEW_PAYMENT_METHOD)
  @Get('payments/deposit-points')
  listDepositPoint(@Query() query: ListDepositPointDto) {
    return this.paymentService.listDepositPoint(query);
  }

  @ApiOperation({
    summary: 'Toggle payment status user',
  })
  @AdminAuth(PaymentMethodApis.EDIT_PAYMENT_METHOD)
  @Post('payments/:paymentId/toggle-status')
  togglePaymentStatus(
    @Param('paymentId') paymentId: number,
    @Body() payload: TogglePaymentStatusDto,
  ) {
    return this.paymentService.togglePaymentStatus(+paymentId, payload);
  }

  @AdminAuth(PaymentMethodApis.REFUND_PAYMENT)
  @ApiOperation({
    summary:
      'Refund a successful top-up payment through the original gateway (MoMo / VTCPay), role ADMIN or role have permission REFUND_PAYMENT',
  })
  @Post('payments/:paymentId/refund')
  adminRefundPayment(
    @Param('paymentId') paymentId: number,
    @GetAdmin() admin: Admin,
    @Body() payload: AdminRefundPaymentDto,
    @I18n() i18n: I18nContext,
  ) {
    return this.paymentService.adminRefundPayment(
      +paymentId,
      admin,
      payload,
      i18n.lang,
    );
  }

  @AdminAuth(PaymentMethodApis.VIEW_PAYMENT_METHOD)
  @Get('payments/:refNumber/sync-order')
  syncOrderStatus(@Param('refNumber') refNumber: string) {
    return this.paymentService.syncOrderStatus(refNumber);
  }

  @AdminAuth(PaymentMethodApis.VIEW_PAYMENT_METHOD)
  @Get('payments/vtcpay/:refNumber/sync-order')
  syncVTCPayOrderStatus(@Param('refNumber') refNumber: string) {
    return this.paymentService.syncVTCPayOrderStatus(refNumber);
  }
}
