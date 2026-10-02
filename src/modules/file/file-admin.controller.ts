import { AdminAuth } from '@common/decorators/admin-auth.decorator';
import { FileApis } from '@common/constants/api.constant';
import { Controller, Delete, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { List } from '@common/utils/list-response';
import { I18n, I18nContext } from 'nestjs-i18n';
import { DeleteResult } from 'typeorm';
import { ListFileDto } from './dto/list-file.dto';
import File from './entities/file.entity';
import { FileService } from './file.service';

@ApiTags('admin/files')
@Controller('admin/files')
export class FileAdminController {
  constructor(private readonly fileService: FileService) {}

  @AdminAuth(FileApis.VIEW_FILE)
  @ApiOperation({
    summary: 'Find all files, role ADMIN or role have permission VIEW_FILE',
  })
  @Get()
  find(@Query() query: ListFileDto): Promise<List<File>> {
    return this.fileService.find(query);
  }

  @AdminAuth(FileApis.VIEW_FILE)
  @Get(':id')
  @ApiOperation({
    summary: 'Get a file, role ADMIN or role have permission VIEW_FILE',
  })
  findOne(@Param('id') id: string, @I18n() i18n: I18nContext): Promise<File> {
    return this.fileService.findOne(+id, i18n.lang);
  }

  @AdminAuth(FileApis.DELETE_FILE)
  @ApiOperation({
    summary: 'Delete a file, role ADMIN or role have permission DELETE_FILE',
  })
  @Delete(':id')
  remove(
    @Param('id') id: string,
    @I18n() i18n: I18nContext,
  ): Promise<DeleteResult> {
    return this.fileService.remove(+id, i18n.lang);
  }
}
