import {
  CheckOrderStatusDto,
  CheckOrderRespStatus,
} from './dto/check-order-status.dto';
import { CreateVTCPayPaymentDto } from './dto/create-vtcpay-payment.dto';
import User from '@modules/user/entities/user.entity';
import { I18n, I18nContext } from 'nestjs-i18n';
import { Controller, Get, Post, Body, Param, Query, Res } from '@nestjs/common';
import { SkipEnvelope } from '@common/decorators/skip-envelope.decorator';
import { PaymentService } from './payment.service';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserAuth } from '@common/decorators/user-auth.decorator';
import { ICheckoutStatus } from './payment.constant';
import { GetAuthUser } from '@common/decorators/current-principal.decorator';
import { CreateMoMoPaymentDto } from './dto/create-momo-payment.dto';
import { RespPostMomoPayment } from './dto/resp-post-momo-payment.dto';
import { Response } from 'express';

@ApiTags('payment')
@Controller('payment')
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}
  // ====VTCPay========
  @Post('')
  @ApiOperation({
    summary: 'Tạo url web view thanh toán qua VTCPay',
  })
  @UserAuth()
  generateVTCPayUrl(
    @Body() payload: CreateVTCPayPaymentDto,
    @GetAuthUser() user: User,
    @I18n() i18n: I18nContext,
  ): Promise<string> {
    return this.paymentService.generateVTCPayUrl(payload, user, i18n.lang);
  }

  @Get('callback')
  @ApiOperation({
    summary: 'Api get payment status from VTC Pay',
  })
  getVTCPayCallback(@Query() payload: ICheckoutStatus): Promise<void> {
    return this.paymentService.getVTCPayCallback(payload);
  }

  @ApiOperation({
    summary: 'Api post payment status from VTC Pay',
  })
  @SkipEnvelope()
  @Post('callback')
  postVTCPayCallback(
    @Body() payload: { data: string; signature: string },
  ): Promise<void> {
    return this.paymentService.postVTCPayCallback(payload);
  }

  // =====MoMo=========
  @Post('/momo')
  @ApiOperation({
    summary: 'Tạo url web view thanh toán qua Momo',
  })
  @UserAuth()
  generateMoMoUrl(
    @Body() payload: CreateMoMoPaymentDto,
    @GetAuthUser() user: User,
    @I18n() i18n: I18nContext,
  ) {
    return this.paymentService.generateMomoUrl(user, payload, i18n.lang);
  }

  @Get('/momo/callback')
  @ApiOperation({
    summary: 'Api get payment status from Momo',
  })
  getMomoCallback(@Query() payload: any, @Res() res: Response) {
    return this.paymentService.getMomoCallback(payload, res);
  }

  @ApiOperation({
    summary: 'Api post payment status from Momo',
  })
  @SkipEnvelope()
  @Post('/momo/callback')
  postMomoCallback(@Body() payload: RespPostMomoPayment) {
    return this.paymentService.postMomoCallback(payload);
  }

  // Payment
  @ApiOperation({
    summary: 'Get payment status from Momo',
  })
  @UserAuth()
  @Get('/:orderId/status')
  getOrderStatus(@GetAuthUser() user: User, @Param('orderId') orderId: string) {
    return this.paymentService.getOrderStatus(orderId, user.id);
  }
}
