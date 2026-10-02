import { UserAuth } from '@common/decorators/user-auth.decorator';
import { GetAuthUser } from '@common/decorators/current-principal.decorator';
import File from '@modules/file/entities/file.entity';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBody,
  ApiConsumes,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { imageFileFilter } from '@common/utils/file-uploading';
import { EnvelopeOfDto } from '@common/utils/swagger-envelope.dto';
import { memoryStorage } from 'multer';
import { I18n, I18nContext } from 'nestjs-i18n';
import { DeleteResult } from 'typeorm';
import { MAX_SIZE_FILE } from './../file/file.constant';
import { ChangePasswordDto } from './dto/change-password.dto';
import { SharePointDto } from './dto/share-point.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import User from './entities/user.entity';
import { UserService } from './user.service';

@ApiTags('user')
@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @UserAuth()
  @ApiOperation({
    summary: 'Get my profile',
  })
  @ApiOkResponse({ type: EnvelopeOfDto(User) })
  @Get('profile')
  profile(@GetAuthUser() user: User, @I18n() i18n: I18nContext): Promise<User> {
    return this.userService.findOne(user.id, i18n.lang);
  }

  @UserAuth()
  @ApiOperation({
    summary:
      'Số điểm nợ hiện tại — FE dùng cho banner "thanh toán nợ trước khi thuê"',
  })
  @ApiOkResponse({
    schema: {
      type: 'object',
      properties: {
        debt: { type: 'number', example: 0 },
        canRent: { type: 'boolean' },
      },
    },
  })
  @Get('debt')
  getDebt(@GetAuthUser() user: User) {
    // Debt = phần balance âm (đi xe quá giờ không đủ điểm). debtPoints
    // không được ghi trong luồng thuê nên không cộng vào đây.
    const debt = Math.max(0, -Number(user.points) || 0);
    return { debt, canRent: debt === 0 };
  }

  @UserAuth()
  @ApiOperation({ summary: 'Upload avatar profile, form data key: avatar' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        avatar: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @Post('avatar')
  @UseInterceptors(
    FileInterceptor('avatar', {
      // memoryStorage: FileService persists to disk or Firebase
      // depending on UPLOAD_DRIVER — the interceptor must not write.
      storage: memoryStorage(),
      fileFilter: imageFileFilter,
      limits: {
        fileSize: MAX_SIZE_FILE,
      },
    }),
  )
  uploadFiles(
    @UploadedFile() file: Express.Multer.File,
    @GetAuthUser() user: User,
    @I18n() i18n: I18nContext,
  ): Promise<File> {
    return this.userService.uploadAvatar(user.id, file, i18n.lang);
  }

  @UserAuth()
  @ApiOperation({
    summary: 'Request delete user',
  })
  @Delete('/request-delete')
  requestDelete(@GetAuthUser() user: User): Promise<DeleteResult> {
    return this.userService.requestDeleteUser(user);
  }

  @UserAuth()
  @ApiOperation({ summary: 'User change password' })
  @Post('changePassword')
  changePassword(
    @Body() changePasswordDto: ChangePasswordDto,
    @I18n() i18n: I18nContext,
    @GetAuthUser() user: User,
  ): Promise<boolean> {
    return this.userService.changePassword(
      user.id,
      changePasswordDto,
      i18n.lang,
    );
  }

  @UserAuth()
  @ApiOperation({ summary: 'Chia sẻ điểm' })
  @Post('sharePoint')
  sharePoint(
    @Body() sharePointDto: SharePointDto,
    @GetAuthUser() user: User,
    @I18n() i18n: I18nContext,
  ): Promise<boolean> {
    return this.userService.sharePoint(sharePointDto, user.id, i18n.lang);
  }

  @UserAuth()
  @ApiOperation({
    summary: 'Update my profile',
  })
  @Put('profile')
  updateProfile(
    @Body() updateProfileDto: UpdateProfileDto,
    @GetAuthUser() user: User,
    @I18n() i18n: I18nContext,
  ) {
    return this.userService.updateProfile(user.id, updateProfileDto, i18n.lang);
  }

  @UserAuth()
  @ApiOperation({ summary: 'Find one user by id' })
  @ApiOkResponse({ type: EnvelopeOfDto(User) })
  @Get(':id')
  findOne(@Param('id') id: string, @I18n() i18n: I18nContext): Promise<User> {
    return this.userService.findOne(+id, i18n.lang);
  }

  // @Auth(UserApis.DELETE_USER)
  // @ApiOperation({
  //   summary: '[ADMIN] Soft delete an user, role have permission DELETE_USER',
  // })
  // @Delete(':id')
  // remove(
  //   @Param('id') id: string,
  //   @GetAuthUser() user: User,
  //   @I18n() i18n: I18nContext,
  // ): Promise<DeleteResult> {
  //   return this.userService.remove(+id, user, i18n.lang);
  // }

  @UserAuth()
  @ApiOperation({ summary: 'Get user by phone' })
  @Get('phone/:phone')
  getUserPhone(
    @Param('phone') phone: string,
    @I18n() i18n: I18nContext,
  ): Promise<User> {
    return this.userService.findByPhone(phone, i18n.lang);
  }
}
