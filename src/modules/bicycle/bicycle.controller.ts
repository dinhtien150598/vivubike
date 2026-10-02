import Bicycle from '@modules/bicycle/entities/bicycle.entity';
import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { List } from '@common/utils/list-response';
import {
  EnvelopeOfDto,
  PaginatedEnvelopeDto,
} from '@common/utils/swagger-envelope.dto';
import { I18n, I18nContext } from 'nestjs-i18n';
import { BicycleService } from './bicycle.service';
import { DetailBicycleDto } from './dto/detail-bicycle.dto';
import { FindByNameDto } from './dto/find-by-name.dto';
import { ListBicycleDto } from './dto/list-bicycle.dto';

/**
 * Fleet CRUD. The trip routes that used to live here (unlock,
 * temporaryUnlock, scan/:code) moved to rent/trip.controller — same
 * /bicycle wire paths, now owned by the rent module.
 */
@ApiTags('bicycle')
@Controller('bicycle')
export class BicycleController {
  constructor(private readonly bicycleService: BicycleService) {}

  @ApiOperation({ summary: 'Find all bicycle' })
  @ApiOkResponse({ type: PaginatedEnvelopeDto(Bicycle) })
  @Get()
  find(@Query() query: ListBicycleDto): Promise<List<Bicycle>> {
    return this.bicycleService.find(query);
  }

  @ApiOperation({ summary: 'Find by name' })
  @Get('find-by-name')
  findByName(@Query() query: FindByNameDto): Promise<Bicycle[]> {
    return this.bicycleService.findByName(query);
  }

  @ApiOperation({ summary: 'Find a bicycle' })
  @ApiOkResponse({ type: EnvelopeOfDto(Bicycle) })
  @Get(':id')
  findOne(
    @Param('id') id: string,
    @Query() detailBicycleDto: DetailBicycleDto,
    @I18n() i18n: I18nContext,
  ): Promise<Bicycle> {
    return this.bicycleService.findOne(+id, i18n.lang, detailBicycleDto);
  }
}
