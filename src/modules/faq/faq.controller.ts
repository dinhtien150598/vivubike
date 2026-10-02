import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { List } from '@common/utils/list-response';
import { I18n, I18nContext } from 'nestjs-i18n';
import { ListFaqDto } from './dto/list-faq.dto';
import FAQ from './entities/faq.entity';
import { FaqService } from './faq.service';

@ApiTags('faq')
@Controller('faq')
export class FaqController {
  constructor(private readonly faqService: FaqService) {}

  @ApiOperation({ summary: 'Find all FAQs' })
  @Get()
  find(@Query() query: ListFaqDto): Promise<List<FAQ>> {
    return this.faqService.find(query);
  }

  @ApiOperation({ summary: 'Find a FAQ' })
  @Get(':id')
  findOne(@Param('id') id: string, @I18n() i18n: I18nContext): Promise<FAQ> {
    return this.faqService.findOne(+id, i18n.lang);
  }
}
