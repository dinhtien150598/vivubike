import { AdminAuth } from '@common/decorators/admin-auth.decorator';
import { StationApis } from '@common/constants/api.constant';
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
import { List } from '@common/utils/list-response';
import { I18n, I18nContext } from 'nestjs-i18n';
import { DeleteResult } from 'typeorm';
import { CreateStationDto } from './dto/create-station.dto';
import { ListStationDto } from './dto/list-station.dto';
import { UpdateStationDto } from './dto/update-station.dto';
import Station from './entities/station.entity';
import { StationService } from './station.service';

@ApiTags('admin/stations')
@Controller('admin/stations')
export class StationAdminController {
  constructor(private readonly stationService: StationService) {}

  @AdminAuth(StationApis.ADD_STATION)
  @ApiOperation({
    summary: 'Tạo trạm xe, role have permission ADD_STATION',
  })
  @Post()
  create(
    @Body() createStationDto: CreateStationDto,
    @I18n() i18n: I18nContext,
  ): Promise<Station> {
    return this.stationService.create(createStationDto, i18n.lang);
  }

  @AdminAuth(StationApis.VIEW_STATION)
  @ApiOperation({ summary: 'Find all station, Admin role' })
  @Get()
  adminFindAll(@Query() query: ListStationDto): Promise<List<Station>> {
    return this.stationService.adminFindAll(query);
  }

  @ApiOperation({ summary: 'Find one station, Admin role' })
  @AdminAuth(StationApis.VIEW_STATION)
  @Get(':id')
  adminFindOne(
    @Param('id') id: string,
    @I18n() i18n: I18nContext,
  ): Promise<Station> {
    return this.stationService.findOne(+id, i18n.lang);
  }

  @AdminAuth(StationApis.EDIT_STATION)
  @ApiOperation({
    summary: 'Update a station, role have permission EDIT_STATION',
  })
  @Put(':id')
  update(
    @Param('id') id: string,
    @Body() updateStationDto: UpdateStationDto,
    @I18n() i18n: I18nContext,
  ): Promise<Station> {
    return this.stationService.update(+id, updateStationDto, i18n.lang);
  }

  @AdminAuth(StationApis.DELETE_STATION)
  @ApiOperation({
    summary: 'Delete a station, role have permission DELETE_STATION',
  })
  @Delete(':id')
  remove(
    @Param('id') id: string,
    @I18n() i18n: I18nContext,
  ): Promise<DeleteResult> {
    return this.stationService.remove(+id, i18n.lang);
  }
}
