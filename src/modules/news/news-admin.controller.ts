import { AdminAuth } from '@common/decorators/admin-auth.decorator';
import { GetAdmin } from '@common/decorators/current-principal.decorator';
import { NewsApis } from '@common/constants/api.constant';
import Admin from '@modules/admin/entities/admin.entity';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { I18n, I18nContext } from 'nestjs-i18n';
import { DeleteResult } from 'typeorm';
import { CreateNewsDto } from './dto/create-news.dto';
import { UpdateNewsDto } from './dto/update-news.dto';
import News from './entities/news.entity';
import { NewsService } from './news.service';

@ApiTags('admin/news')
@Controller('admin/news')
export class NewsAdminController {
  constructor(private readonly newsService: NewsService) {}

  @AdminAuth(NewsApis.ADD_NEWS)
  @ApiOperation({
    summary: 'Create a news, role ADMIN or role have permission ADD_NEWS',
  })
  @Post()
  create(
    @Body() createNewsDto: CreateNewsDto,
    @GetAdmin() admin: Admin,
  ): Promise<News> {
    return this.newsService.create(createNewsDto, admin);
  }

  @AdminAuth(NewsApis.EDIT_NEWS)
  @ApiOperation({
    summary: 'Update a news, role ADMIN or role have permission EDIT_NEWS',
  })
  @Put(':id')
  update(
    @Param('id') id: string,
    @Body() updateNewsDto: UpdateNewsDto,
    @I18n() i18n: I18nContext,
  ): Promise<News> {
    return this.newsService.update(+id, updateNewsDto, i18n.lang);
  }

  @AdminAuth(NewsApis.DELETE_NEWS)
  @ApiOperation({
    summary: 'Delete a news, role ADMIN or role have permission DELETE_NEWS',
  })
  @Delete(':id')
  remove(
    @Param('id') id: string,
    @I18n() i18n: I18nContext,
  ): Promise<DeleteResult> {
    return this.newsService.remove(+id, i18n.lang);
  }
}
