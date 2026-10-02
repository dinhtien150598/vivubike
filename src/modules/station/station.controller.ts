import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { List } from '@common/utils/list-response';
import {
  EnvelopeOfDto,
  PaginatedEnvelopeDto,
} from '@common/utils/swagger-envelope.dto';
import { I18n, I18nContext } from 'nestjs-i18n';
import { DetailStationDto } from './dto/detail-station.dto';
import { ListStationDto } from './dto/list-station.dto';
import { NearStationInOrganizationDto } from './dto/near-station-organization.dto';
import { NearStationDto } from './dto/near-station.dto';
import { StationNearUserDto } from './dto/station-near-user.dto';
import Station from './entities/station.entity';
import { StationLocationSuggest } from './station.constant';
import { StationService } from './station.service';

@ApiTags('station')
@Controller('station')
export class StationController {
  constructor(private readonly stationService: StationService) {}

  @Get()
  @ApiOperation({ summary: 'Find all station, user role' })
  @ApiOkResponse({ type: PaginatedEnvelopeDto(Station) })
  find(@Query() query: ListStationDto): Promise<List<Station>> {
    return this.stationService.find(query);
  }

  @ApiOperation({ summary: 'List Trạm gợi ý' })
  @Get('suggest')
  listSuggestStation() {
    return StationLocationSuggest;
  }

  @ApiOperation({ summary: 'Trả về trạm gần user nhất' })
  @Get('near-by-me')
  getStationNearUser(
    @Query() query: StationNearUserDto,
    @I18n() i18n: I18nContext,
  ) {
    return this.stationService.stationNearByMe(query, i18n.lang);
  }

  @ApiOperation({ summary: 'Tìm trạm gợi ý gần nhất, khoảng cách < 10km' })
  @Get('near')
  findNear(@Query() query: NearStationDto): Promise<List<Station>> {
    return this.stationService.findNear(query);
  }

  @ApiOperation({ summary: 'Tìm trạm trong tỉnh/thành phố' })
  @Get('near-in-organization')
  findNearInOrganization(
    @Query() query: NearStationInOrganizationDto,
    @I18n() i18n: I18nContext,
  ): Promise<List<Station>> {
    return this.stationService.findNearInOrganization(query, i18n.lang);
  }

  @ApiOperation({ summary: 'Find a station' })
  @ApiOkResponse({ type: EnvelopeOfDto(Station) })
  @Get(':id')
  findOne(
    @Param('id') id: string,
    @Query() detailStionDto: DetailStationDto,
    @I18n() i18n: I18nContext,
  ): Promise<Station> {
    return this.stationService.findOneWithDistance(
      +id,
      detailStionDto,
      i18n.lang,
    );
  }
}
