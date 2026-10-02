import { UserAuth } from '@common/decorators/user-auth.decorator';
import { GetAuthUser } from '@common/decorators/current-principal.decorator';
import { IdempotencyInterceptor } from '@common/interceptors/idempotency.interceptor';
import Bicycle from '@modules/bicycle/entities/bicycle.entity';
import Rent from '@modules/rent/entities/rent.entity';
import Reservation from '@modules/rent/entities/reservation.entity';
import User from '@modules/user/entities/user.entity';
import {
  Body,
  Controller,
  Get,
  Logger,
  Param,
  ParseIntPipe,
  Post,
  UseInterceptors,
} from '@nestjs/common';
import { Ctx, EventPattern, Payload, RmqContext } from '@nestjs/microservices';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { EnvelopeOfDto } from '@common/utils/swagger-envelope.dto';
import { I18n, I18nContext } from 'nestjs-i18n';
import { ReserveBicycleDto } from './dto/reserve-bicycle.dto';
import { TemporaryUnlockBicycleDto } from './dto/tempo-unlock-bicycle.dto';
import { UnlockBicycleDto } from './dto/unlock-bicycle.dto';
import { ReservationService } from './reservation.service';
import { TripService } from './trip.service';

/**
 * User-facing trip routes keep their historical /bicycle wire paths
 * (they moved here from BicycleController) plus the RMQ handlers for
 * the trip lifecycle: telemetry packets and the warning-end-rent job.
 * The money-moving POSTs are idempotent via the Idempotency-Key header.
 */
@ApiTags('bicycle')
@Controller('bicycle')
export class TripController {
  private readonly logger = new Logger(TripController.name);

  constructor(
    private readonly tripService: TripService,
    private readonly reservationService: ReservationService,
  ) {}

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
  @UseInterceptors(IdempotencyInterceptor)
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
  @UseInterceptors(IdempotencyInterceptor)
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

  // ======== Task 2.3 — reservation (giữ xe 10 phút) ========

  @UserAuth()
  @ApiOperation({
    summary:
      'Giữ xe tại trạm trong 10 phút trước khi đến mở khóa (reservation)',
  })
  @ApiOkResponse({ type: EnvelopeOfDto(Reservation) })
  @Post('reserve')
  reserve(
    @Body() reserveBicycleDto: ReserveBicycleDto,
    @GetAuthUser() user: User,
    @I18n() i18n: I18nContext,
  ) {
    return this.reservationService.reserve(
      reserveBicycleDto.bicycleId,
      user,
      i18n.lang,
    );
  }

  @UserAuth()
  @ApiOperation({ summary: 'Hủy giữ xe trước khi hết thời gian' })
  @Post('reserve/:reservationId/cancel')
  cancelReserve(
    @Param('reservationId', ParseIntPipe) reservationId: number,
    @GetAuthUser() user: User,
    @I18n() i18n: I18nContext,
  ) {
    return this.reservationService.cancelOwn(reservationId, user, i18n.lang);
  }

  // cảnh báo chuyến đi sắp hết hạn vé / trạm đóng cửa (15'/5' trước
  // deadline — redesign 2026-10-02)
  @EventPattern('schedule_warning_end_rent')
  async scheduleWarningEndRent(
    @Payload() payload: { userId: number; deadline: string; rentId: number },
    @Ctx() context: RmqContext,
  ) {
    try {
      await this.tripService.scheduleWarningEndRent(
        +payload.userId,
        payload.deadline,
        +payload.rentId,
      );
      this.ack(context);
    } catch (error) {
      this.logger.error(
        `[EventPattern-schedule_warning_end_rent] errors: ${error?.message}`,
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
      this.logger.error(
        `[EventPattern-sync_status_user_rent] errors: ${error?.message}`,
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
