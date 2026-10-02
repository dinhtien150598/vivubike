import { AdminAuth } from '@common/decorators/admin-auth.decorator';
import { GetAdmin } from '@common/decorators/current-principal.decorator';
import { RentApis } from '@common/constants/api.constant';
import Admin from '@modules/admin/entities/admin.entity';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { List } from '@common/utils/list-response';
import { I18n, I18nContext } from 'nestjs-i18n';
import { ListRentDto } from './dto/list-rent.dto';
import Rent from './entities/rent.entity';
import { RentService } from './rent.service';
import { ManualEndRentDto } from './dto/manual-end-rent.dto';
import { ListTrackingUserDto } from './dto/list-tracking-user.dto';
import { RefundRentDto } from './dto/refund-rent.dto';
import { ListRentTraceHistoryDto } from './dto/list-renttrace-history.dto';
import { TripService } from './trip.service';

@ApiTags('admin/rents')
@Controller('admin/rents')
export class RentAdminController {
  constructor(
    private readonly rentService: RentService,
    private readonly tripService: TripService,
  ) {}

  @AdminAuth(RentApis.VIEW_RENT)
  @ApiOperation({
    summary: 'List tất cả chuyến xe đang thuê, role have permission VIEW_RENT',
  })
  @Get('')
  find(
    @Query() query: ListRentDto,
    @I18n() i18n: I18nContext,
  ): Promise<List<Rent>> {
    return this.rentService.find(query, i18n.lang);
  }

  @AdminAuth(RentApis.VIEW_RENT)
  @ApiOperation({ summary: 'List rent trace history' })
  @Get(':rentId/rent-trace-history')
  listRentTraceHistory(
    @Param('rentId') rentId: number,
    @Query() query: ListRentTraceHistoryDto,
  ) {
    return this.rentService.listRentTraceHistory(+rentId, query);
  }

  @AdminAuth(RentApis.VIEW_RENT)
  @ApiOperation({
    summary:
      'List hành trình đi của user theo rentId, role have permission VIEW_RENT',
  })
  @Get(':id/tracking')
  findTrackingByUser(@Param('id') id: string, @I18n() i18n: I18nContext) {
    return this.rentService.findTrackingByUser(+id, i18n.lang);
  }

  @AdminAuth(RentApis.VIEW_RENT)
  @ApiOperation({
    summary: 'View a rent, role have permission VIEW_RENT',
  })
  @Get(':id')
  findOne(@Param('id') id: string, @I18n() i18n: I18nContext): Promise<Rent> {
    return this.rentService.findOne(+id, i18n.lang);
  }

  @AdminAuth(RentApis.EDIT_RENT)
  @ApiOperation({
    summary: 'Manual end rent user, role have permission EDIT_RENT',
  })
  @Post(':rentId/manual-end')
  manualEndRent(
    @Param('rentId') rentId: number,
    @GetAdmin() admin: Admin,
    @Body() payload: ManualEndRentDto,
    @I18n() i18n: I18nContext,
  ) {
    return this.tripService.manualEndRent(admin, +rentId, payload, i18n.lang);
  }

  @AdminAuth(RentApis.EDIT_RENT)
  @ApiOperation({
    summary: 'Hoàn tiền chuyến đi',
  })
  @Post(':rentId/refund')
  refundRent(@Param('rentId') rentId: number, @Body() payload: RefundRentDto) {
    return this.rentService.refundRent(+rentId, payload);
  }

  @AdminAuth(RentApis.DELETE_RENT)
  @ApiOperation({
    summary: 'Delete a rent, role have permission DELETE_RENT',
  })
  @Delete(':id')
  remove(@Param('id') id: string, @I18n() i18n: I18nContext): Promise<boolean> {
    return this.rentService.remove(+id, i18n.lang);
  }
}
