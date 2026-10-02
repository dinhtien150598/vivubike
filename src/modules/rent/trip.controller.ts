import { UserAuth } from '@common/decorators/user-auth.decorator';
import { GetAuthUser } from '@common/decorators/current-principal.decorator';
import Bicycle from '@modules/bicycle/entities/bicycle.entity';
import Rent from '@modules/rent/entities/rent.entity';
import User from '@modules/user/entities/user.entity';
import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { Ctx, EventPattern, Payload, RmqContext } from '@nestjs/microservices';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { EnvelopeOfDto } from '@common/utils/swagger-envelope.dto';
import { I18n, I18nContext } from 'nestjs-i18n';
import { TemporaryUnlockBicycleDto } from './dto/tempo-unlock-bicycle.dto';
import { UnlockBicycleDto } from './dto/unlock-bicycle.dto';
import { TripService } from './trip.service';

/**
 * User-facing trip routes keep their historical /bicycle wire paths
 * (they moved here from BicycleController) plus the RMQ handlers for
 * the trip lifecycle: telemetry packets and the warning-end-rent job.
 */
@ApiTags('bicycle')
@Controller('bicycle')
export class TripController {
  constructor(private readonly tripService: TripService) {}

  @ApiOperation({ summary: 'Find a bicycle by QR code' })
  @Get('scan/:code')
  @UserAuth()
  scanLockByCode(
    @Param('code') code: string,
    @GetAuthUser() user: User,
    @I18n() i18n: I18nContext,
  ): Promise<Bicycle> {
    return this.tripService.scanLockByCode(user, code, i18n.lang);
  }

  @UserAuth()
  @ApiOperation({
    summary: 'Thực hiện mở khóa và bắt đầu thuê xe',
  })
  @ApiOkResponse({ type: EnvelopeOfDto(Rent) })
  @Post('unlock')
  startRent(
    @Body() unlockBicycleDto: UnlockBicycleDto,
    @GetAuthUser() user: User,
    @I18n() i18n: I18nContext,
  ) {
    return this.tripService.startRent(unlockBicycleDto, user, i18n.lang);
  }

  @UserAuth()
  @ApiOperation({
    summary: 'Temporary unlock bicycle',
  })
  @Post('temporaryUnlock')
  temporaryUnlock(
    @Body() temporaryUnlockBicycleDto: TemporaryUnlockBicycleDto,
    @GetAuthUser() user: User,
    @I18n() i18n: I18nContext,
  ) {
    return this.tripService.temporaryUnlock(
      temporaryUnlockBicycleDto,
      user,
      i18n.lang,
    );
  }

  // cảnh báo chuyến đi sắp hết tiền
  @EventPattern('schedule_warning_end_rent')
  async scheduleWarningEndRent(
    @Payload() payload: { userId: number; sheduleTime: string; rentId: number },
    @Ctx() context: RmqContext,
  ) {
    try {
      await this.tripService.scheduleWarningEndRent(
        +payload.userId,
        payload.sheduleTime,
        +payload.rentId,
      );
      this.ack(context);
    } catch (error) {
      console.log(
        '[EventPattern-schedule_warning_end_rent]🛑️ ~ Errors ',
        error,
      );
      this.drop(context);
    }
  }

  // using rabbitmq for save status lock
  @EventPattern('sync_status_user_rent')
  async applyTelemetryPacket(
    @Payload()
    payload: { IMEI: string; sendNoti?: boolean; saveTracking?: boolean },
    @Ctx() context: RmqContext,
  ) {
    try {
      await this.tripService.applyTelemetryPacket(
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
