import { AdminAuth } from '@common/decorators/admin-auth.decorator';
import { GuideApis } from '@common/constants/api.constant';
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
import { CreateGuideDto } from './dto/create-guide.dto';
import { UpdateGuideDto } from './dto/update-guide.dto';
import Guide from './entities/guide.entity';
import { GuideService } from './guide.service';

@ApiTags('admin/guides')
@Controller('admin/guides')
export class GuideAdminController {
  constructor(private readonly guideService: GuideService) {}

  @AdminAuth(GuideApis.ADD_GUIDE)
  @ApiOperation({
    summary: 'Create a guide, role ADMIN or role have permission ADD_GUIDE',
  })
  @Post()
  create(
    @Body() createGuideDto: CreateGuideDto,
    @I18n() i18n: I18nContext,
  ): Promise<Guide> {
    return this.guideService.create(createGuideDto, i18n.lang);
  }

  @AdminAuth(GuideApis.EDIT_GUIDE)
  @ApiOperation({
    summary: 'Update a guide, role ADMIN or role have permission EDIT_GUIDE',
  })
  @Put(':id')
  update(
    @Param('id') id: string,
    @Body() updateGuideDto: UpdateGuideDto,
    @I18n() i18n: I18nContext,
  ): Promise<Guide> {
    return this.guideService.update(+id, updateGuideDto, i18n.lang);
  }

  @AdminAuth(GuideApis.DELETE_GUIDE)
  @ApiOperation({
    summary: 'Delete a guide, role ADMIN or role have permission DELETE_GUIDE',
  })
  @Delete(':id')
  remove(
    @Param('id') id: string,
    @I18n() i18n: I18nContext,
  ): Promise<DeleteResult> {
    return this.guideService.remove(+id, i18n.lang);
  }
}
