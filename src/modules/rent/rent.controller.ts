import { UserAuth } from '@common/decorators/user-auth.decorator';
import { GetAuthUser } from '@common/decorators/current-principal.decorator';
import { IdempotencyInterceptor } from '@common/interceptors/idempotency.interceptor';
import User from '@modules/user/entities/user.entity';
import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseInterceptors,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { List } from '@common/utils/list-response';
import { EnvelopeOfDto } from '@common/utils/swagger-envelope.dto';
import { I18n, I18nContext } from 'nestjs-i18n';
import { EndRentDto } from './dto/end-rent.dto';
import { MyTripDto } from './dto/my-trip.dto';
import { RentingDto } from './dto/renting.dto';
import Rent from './entities/rent.entity';
import { RentService } from './rent.service';
import { TripService } from './trip.service';

@ApiTags('rent')
@Controller('rent')
export class RentController {
  constructor(
    private readonly rentService: RentService,
    private readonly tripService: TripService,
  ) {}

  @UserAuth()
  @ApiOperation({ summary: 'List chuyến xe đang thuê của user' })
  @Get('renting')
  renting(
    @Query() rentingDto: RentingDto,
    @GetAuthUser() user: User,
  ): Promise<List<Rent>> {
    return this.rentService.renting(rentingDto, user);
  }

  @UserAuth()
  @ApiOperation({ summary: 'Find my trip has been completed' })
  @Get('myTrip')
  myTrip(
    @Query() myTripDto: MyTripDto,
    @GetAuthUser() user: User,
  ): Promise<List<Rent>> {
    return this.rentService.myTrip(myTripDto, user);
  }

  @UserAuth()
  @ApiOperation({
    summary: 'End a rent, give back bicycle',
  })
  @ApiOkResponse({ type: EnvelopeOfDto(Rent) })
  @Post('end')
  @UseInterceptors(IdempotencyInterceptor)
  end(
    @Body() endRentDto: EndRentDto,
    @GetAuthUser() user: User,
    @I18n() i18n: I18nContext,
  ) {
    return this.tripService.endRent(endRentDto, user, i18n.lang);
  }

  @UserAuth()
  @ApiOperation({
    summary:
      'User thực hiện mở khoá xe, trường hợp thuê thành công nhưng khoá không mở',
  })
  @Post('/:rentId/unlock-pending-rent')
  unlockPendingRent(
    @Param('rentId') rentId: number,
    @GetAuthUser() user: User,
    @I18n() i18n: I18nContext,
  ) {
    return this.tripService.unlockPendingRent(+rentId, user, i18n.lang);
  }

  @UserAuth()
  @ApiOperation({
    summary:
      'User thực hiện huỷ chuyến đi, trường hợp thuê thành công nhưng khoá không mở',
  })
  @Post('/:rentId/cancel-pending-rent')
  cancelPendingRent(
    @Param('rentId') rentId: number,
    @GetAuthUser() user: User,
    @I18n() i18n: I18nContext,
  ) {
    return this.tripService.cancelPendingRent(+rentId, user, i18n.lang);
  }
}
