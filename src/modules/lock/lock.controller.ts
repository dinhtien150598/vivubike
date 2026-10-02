import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { LockWebhookGuard } from '@common/guards/lock-webhook.guard';
import { Ctx, EventPattern, Payload, RmqContext } from '@nestjs/microservices';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CreateLockMessageDto } from './dto/create-lock-message.dto';
import { QueueSyncLockNearStationDto } from './dto/queue-sync-lock-near-station.dto';
import { QueueUpdateStatusBicycleRentDto } from './dto/queue-update-status-bicycle-rent.dto';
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

  @EventPattern('position_interval_renting')
  async positionIntervalRenting(
    @Payload() payload: { IMEI: string },
    @Ctx() context: RmqContext,
  ) {
    try {
      await this.lockService.setPositionIntervalRenting(payload.IMEI);
      this.ack(context);
    } catch (error) {
      console.log(
        '[EventPattern-position_interval_renting]🛑️ ~ Errors ',
        error,
      );
      this.drop(context);
    }
  }

  @EventPattern('position_interval_locked')
  async positionIntervalLocked(
    @Payload() payload: { IMEI: string },
    @Ctx() context: RmqContext,
  ) {
    try {
      await this.lockService.setPositionIntervalLocked(payload.IMEI);
      this.ack(context);
    } catch (error) {
      console.log('[EventPattern-position_interval_locked]🛑️ ~ Errors ', error);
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

  // cảnh báo chuyến đi sắp hết tiền
  @EventPattern('schedule_warning_end_rent')
  async scheduleWarningEndRent(
    @Payload() payload: { userId: number; sheduleTime: string; rentId: number },
    @Ctx() context: RmqContext,
  ) {
    try {
      await this.lockService.scheduleWarningEndRent(
        +payload.userId,
        payload.sheduleTime,
        +payload.rentId,
      );
      this.ack(context);
    } catch (error) {
      console.log(
        '[EventPattern-position_interval_endrent]🛑️ ~ Errors ',
        error,
      );
      this.drop(context);
    }
  }

  // ======= Queue excute =========

  // using rabbitmq for save status lock
  @EventPattern('sync_status_user_rent')
  async queueSyncStatusUserRent(
    @Payload()
    payload: { IMEI: string; sendNoti?: boolean; saveTracking?: boolean },
    @Ctx() context: RmqContext,
  ) {
    try {
      await this.lockService.queueSyncStatusUserRent(
        payload.IMEI,
        payload?.sendNoti,
        payload?.saveTracking,
      );
      this.ack(context);
    } catch (error) {
      console.log('[EventPattern-sync_status_user_rent]🛑️ ~ Errors ', error);
      this.drop(context);
    }
  }

  // using rabbitmq for save status lock
  // @EventPattern('sync_status_message_lock')
  // async queueSyncStatusMessageLock(
  //   @Payload() payload: CreateLockMessageDto,
  //   @Ctx() context: RmqContext,
  // ) {
  //   try {
  //     const rs = await this.lockService.queueSyncStatusMessageLock(payload);
  //     this.ack(context);
  //   } catch (error) {
  //     console.log(
  //       '[EventPattern-sync_status_message_lock]🛑️ ~ Errors ',
  //       error,
  //     );
  //     this.drop(context);
  //   }
  // }

  // using rabbitmq for save status lock
  @EventPattern('queue_update_status_bicycle_rent')
  async queueUpdateStatusBicycleAndRent(
    @Payload() payload: QueueUpdateStatusBicycleRentDto,
    @Ctx() context: RmqContext,
  ) {
    try {
      const rs = await this.lockService.queueUpdateStatusBicycleRent(payload);
      this.ack(context);
    } catch (error) {
      console.log(
        '[EventPattern-queue_update_status_bicycle_rent]🛑️ ~ Errors ',
        error,
      );
      this.drop(context);
    }
  }

  // using rabbitmq for save status lock
  @EventPattern('queue_sync_lock_near_station')
  async queueSyncLockNearStation(
    @Payload() payload: QueueSyncLockNearStationDto,
    @Ctx() context: RmqContext,
  ) {
    try {
      const rs = await this.lockService.queueSyncLockNearStation(payload);
      this.ack(context);
    } catch (error) {
      console.log(
        '[EventPattern-queue_sync_lock_near_station]🛑️ ~ Errors ',
        error,
      );
      this.drop(context);
    }
  }

  @EventPattern('check_lock_open_by_rent')
  async queueCheckLockOpenByRent(
    @Payload() payload: { IMEI: string },
    @Ctx() context: RmqContext,
  ) {
    try {
      await this.lockService.queueCheckLockOpenByRent(payload.IMEI);
      this.ack(context);
    } catch (error) {
      console.log(
        '[EventPattern-position_interval_scan_qr]🛑️ ~ Errors ',
        error,
      );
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
        '[EventPattern-position_interval_scan_qr]🛑️ ~ Errors ',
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
