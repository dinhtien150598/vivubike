import { AdminAuth } from '@common/decorators/admin-auth.decorator';
import { BicycleApis } from '@common/constants/api.constant';
import Bicycle from '@modules/bicycle/entities/bicycle.entity';
import { RentService } from '@modules/rent/rent.service';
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
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { I18n, I18nContext } from 'nestjs-i18n';
import { BicycleService } from './bicycle.service';
import { CreateBicycleDto } from './dto/create-bicycle.dto';
import { GetLogHistoryDto } from './dto/get-log-history.dto';
import { UpdateBicycleDto } from './dto/update-bicycle.dto';

@ApiTags('admin/bicycles')
@Controller('admin/bicycles')
export class BicycleAdminController {
  constructor(
    private readonly bicycleService: BicycleService,
    private readonly rentService: RentService,
  ) {}

  @ApiOperation({
    summary: 'Create a bicycle, role ADMIN or role have permission ADD_BICYCLE',
  })
  @AdminAuth(BicycleApis.ADD_BICYCLE)
  @Post()
  create(
    @Body() createBicycleDto: CreateBicycleDto,
    @I18n() i18n: I18nContext,
  ): Promise<Bicycle> {
    return this.bicycleService.create(createBicycleDto, i18n.lang);
  }

  @AdminAuth(BicycleApis.EDIT_BICYCLE)
  @ApiOperation({
    summary:
      'Update a bicycle, role ADMIN or role have permission EDIT_BICYCLE',
  })
  @Put(':id')
  update(
    @Param('id') id: string,
    @Body() updateBicycleDto: UpdateBicycleDto,
    @I18n() i18n: I18nContext,
  ): Promise<Bicycle> {
    return this.bicycleService.update(+id, updateBicycleDto, i18n.lang);
  }

  @AdminAuth(BicycleApis.DELETE_BICYCLE)
  @ApiOperation({
    summary:
      'Update a bicycle, role ADMIN or role have permission DELETE_BICYCLE',
  })
  @Delete(':id')
  remove(@Param('id') id: string, @I18n() i18n: I18nContext) {
    return this.bicycleService.remove(+id, i18n.lang);
  }

  @ApiOperation({ summary: 'Find a bicycle by QR code' })
  @Get(':bicycleId/get-log-history')
  @AdminAuth(BicycleApis.EDIT_BICYCLE)
  getLogHistory(
    @Param('bicycleId') bicycleId: number,
    @Query() query: GetLogHistoryDto,
  ) {
    // RentTrace history is owned by the rent module
    return this.rentService.getLogHistoryForBicycle(+bicycleId, query);
  }
}
