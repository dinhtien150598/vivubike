import { UserAuth } from '@common/decorators/user-auth.decorator';
import { GetAuthUser } from '@common/decorators/current-principal.decorator';
import Bicycle from '@modules/bicycle/entities/bicycle.entity';
import User from '@modules/user/entities/user.entity';
import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { List } from '@common/utils/list-response';
import {
  EnvelopeOfDto,
  PaginatedEnvelopeDto,
} from '@common/utils/swagger-envelope.dto';
import { I18n, I18nContext } from 'nestjs-i18n';
import Rent from '@modules/rent/entities/rent.entity';
import { BicycleService } from './bicycle.service';
import { DetailBicycleDto } from './dto/detail-bicycle.dto';
import { FindByNameDto } from './dto/find-by-name.dto';
import { ListBicycleDto } from './dto/list-bicycle.dto';
import { TemporaryUnlockBicycleDto } from './dto/tempo-unlock-bicycle.dto';
import { UnlockBicycleDto } from './dto/unlock-bicycle.dto';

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

  @ApiOperation({ summary: 'Find a bicycle by QR code' })
  @Get('scan/:code')
  @UserAuth()
  findByCode(
    @Param('code') code: string,
    @GetAuthUser() user: User,
    @I18n() i18n: I18nContext,
  ): Promise<Bicycle> {
    return this.bicycleService.findByCode(user, code, i18n.lang);
  }

  @UserAuth()
  @ApiOperation({
    summary: 'Thực hiện mở khóa và bắt đầu thuê xe',
  })
  @ApiOkResponse({ type: EnvelopeOfDto(Rent) })
  @Post('unlock')
  unlock(
    @Body() unlockBicycleDto: UnlockBicycleDto,
    @GetAuthUser() user: User,
    @I18n() i18n: I18nContext,
  ) {
    return this.bicycleService.unlock(unlockBicycleDto, user, i18n.lang);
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
    return this.bicycleService.temporaryUnlock(
      temporaryUnlockBicycleDto,
      user,
      i18n.lang,
    );
  }
}
