import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { List } from '@common/utils/list-response';
import { I18n, I18nContext } from 'nestjs-i18n';
import { ListGuideDto } from './dto/list-guide.dto';
import Guide from './entities/guide.entity';
import { GuideService } from './guide.service';

@ApiTags('guide')
@Controller('guide')
export class GuideController {
  constructor(private readonly guideService: GuideService) {}

  @ApiOperation({ summary: 'Find all guide' })
  @Get()
  find(@Query() query: ListGuideDto): Promise<List<Guide>> {
    return this.guideService.find(query);
  }

  @ApiOperation({ summary: 'Find a guide' })
  @Get(':id')
  findOne(@Param('id') id: string, @I18n() i18n: I18nContext): Promise<Guide> {
    return this.guideService.findOne(+id, i18n.lang);
  }
}
