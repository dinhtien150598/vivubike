import { Get, Controller, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { List } from '@common/utils/list-response';
import { I18n, I18nContext } from 'nestjs-i18n';
import { ListNewsDto } from './dto/list-news.dto';
import News from './entities/news.entity';
import { NewsService } from './news.service';

@ApiTags('news')
@Controller('news')
export class NewsController {
  constructor(private readonly newsService: NewsService) {}

  @ApiOperation({ summary: 'Find all news' })
  @Get()
  find(@Query() query: ListNewsDto): Promise<List<News>> {
    return this.newsService.find(query);
  }

  @ApiOperation({ summary: 'Find a news' })
  @Get(':id')
  findOne(@Param('id') id: string, @I18n() i18n: I18nContext): Promise<News> {
    return this.newsService.findOne(+id, i18n.lang);
  }
}
