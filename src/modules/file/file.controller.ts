import { MAX_SIZE_FILE } from './file.constant';
import { UserAuth } from '@common/decorators/user-auth.decorator';
import { GetAuthUser } from '@common/decorators/current-principal.decorator';
import User from '@modules/user/entities/user.entity';
import {
  Controller,
  Get,
  Param,
  Post,
  Res,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { imageFileFilter } from '@common/utils/file-uploading';
import { I18n, I18nContext } from 'nestjs-i18n';
import File from './entities/file.entity';
import { FileService } from './file.service';
import { memoryStorage } from 'multer';
import { Response } from 'express';

@ApiTags('file')
@Controller('file')
export class FileController {
  constructor(private readonly fileService: FileService) {}

  @UserAuth()
  @ApiOperation({ summary: 'Upload files, max 10 file. Form data key: files' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        files: {
          type: 'array',
          items: {
            type: 'string',
            format: 'binary',
          },
        },
      },
    },
  })
  @Post()
  @UseInterceptors(
    // memoryStorage + explicit filter/limit here: an inline diskStorage
    // config previously overrode the MulterModule defaults and silently
    // dropped the image filter and the 5MB size limit on this route.
    // FileService persists the buffer to disk or Firebase depending on
    // UPLOAD_DRIVER.
    FilesInterceptor('files', 10, {
      storage: memoryStorage(),
      fileFilter: imageFileFilter,
      limits: {
        fileSize: MAX_SIZE_FILE,
      },
    }),
  )
  uploadFiles(
    @UploadedFiles() files: Express.Multer.File[],
    @GetAuthUser() user: User,
    @I18n() i18n: I18nContext,
  ): Promise<File[]> {
    return this.fileService.uploadFiles(files, user, i18n.lang);
  }

  @ApiOperation({
    summary: 'Get file upload',
  })
  @Get('/:imgPath')
  getUploadFile(
    @Param('imgPath') path: string,
    @Res() res: Response,
    @I18n() i18n: I18nContext,
  ) {
    return this.fileService.getUploadFile(path, res, i18n.lang);
  }
}
