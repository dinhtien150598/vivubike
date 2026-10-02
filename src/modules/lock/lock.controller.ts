import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { LockWebhookGuard } from '@common/guards/lock-webhook.guard';
import { Ctx, EventPattern, Payload, RmqContext } from '@nestjs/microservices';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CreateLockMessageDto } from './dto/create-lock-message.dto';
import { LockService } from './lock.service';

@ApiTags('lock')
@Controller('lock')
export class LockController {
  constructor(private readonly lockService: LockService) {}

  /**
   * @WHAT : ======== SERVER LOCK =========
   */
  // ==== OLD MODEL =======
  @ApiOperation({
    summary: 'Create a message from lock',
  })
  @UseGuards(LockWebhookGuard)
  @Post('message')
  createMessage(
    @Body() createLockMessageDto: CreateLockMessageDto,
  ): Promise<any> {
    return this.lockService.createMessage(createLockMessageDto);
  }

  // ==== NEW MODEL ======
  @ApiOperation({
    summary: 'Nhận message data từ khóa',
  })
  @UseGuards(LockWebhookGuard)
  @Post('message-data')
  createMessageData(
    @Body() createLockMessageDto: CreateLockMessageDto,
  ): Promise<any> {
    return this.lockService.createMessageData(createLockMessageDto);
  }

  // ============= QUEUE schedule ==========
  @EventPattern('position_interval_scan_qr')
  async positionIntervalScanQr(
    @Payload() payload: { IMEI: string },
    @Ctx() context: RmqContext,
  ) {
    try {
      await this.lockService.registerJobPositionIntervalScanQr(payload.IMEI);
      this.ack(context);
    } catch (error) {
      console.log(
        '[EventPattern-position_interval_scan_qr]🛑️ ~ Errors ',
        error,
      );
      this.drop(context);
    }
  }

  @EventPattern('position_interval_endrent')
  async positionIntervalEndrent(
    @Payload() payload: { IMEI: string },
    @Ctx() context: RmqContext,
  ) {
    try {
      await this.lockService.registerJobPositionIntervalEndRent(payload.IMEI);
      this.ack(context);
    } catch (error) {
      console.log(
        '[EventPattern-position_interval_endrent]🛑️ ~ Errors ',
        error,
      );
      this.drop(context);
    }
  }

  // cảnh báo chuyến đi sắp hết tiền (schedule_warning_end_rent) và telemetry
  // (sync_status_user_rent) đã chuyển sang rent/trip.controller — rent module
  // owns the trip lifecycle

  // ======= Queue excute =========

  @EventPattern('check_lock_open_by_rent')
  async queueCheckLockOpenByRent(
    @Payload() payload: { IMEI: string },
    @Ctx() context: RmqContext,
  ) {
    try {
      await this.lockService.queueCheckLockOpenByRent(payload.IMEI);
      this.ack(context);
    } catch (error) {
      console.log('[EventPattern-check_lock_open_by_rent]🛑️ ~ Errors ', error);
      this.drop(context);
    }
  }

  @EventPattern('check_lock_open_by_temporary')
  async queueCheckLockOpenByTemporary(
    @Payload() payload: { IMEI: string },
    @Ctx() context: RmqContext,
  ) {
    try {
      await this.lockService.queueCheckLockOpenByTemporary(payload.IMEI);
      this.ack(context);
    } catch (error) {
      console.log(
        '[EventPattern-check_lock_open_by_temporary]🛑️ ~ Errors ',
        error,
      );
      this.drop(context);
    }
  }

  ack(context: RmqContext) {
    const channel = context.getChannelRef();
    const originalMsg = context.getMessage();
    channel.ack(originalMsg);
  }

  drop(context: RmqContext) {
    const channel = context.getChannelRef();
    const originalMsg = context.getMessage();
    channel.reject(originalMsg, false);
  }
}
