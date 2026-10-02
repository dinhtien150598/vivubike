import { UserAuth } from '@common/decorators/user-auth.decorator';
import { GetAuthUser } from '@common/decorators/current-principal.decorator';
import User from '@modules/user/entities/user.entity';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { List } from '@common/utils/list-response';
import { I18n, I18nContext } from 'nestjs-i18n';
import { DeleteResult, UpdateResult } from 'typeorm';
import { DeleteMultiNotificationDto } from './dto/notification/delete-multi-notification.dto';
import { ListNotificationDto } from './dto/notification/list-notification.dto';
import { ReadNotificationDto } from './dto/notification/read-notification.dto';
import Notification from './entities/notification.entity';
import { NotificationService } from './notification.service';

@ApiTags('notification')
@Controller('notification')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  /**
   * Notification of user
   */

  @UserAuth()
  @ApiOperation({ summary: 'Find all my notice' })
  @Get('my')
  findMyNotice(
    @Query() query: ListNotificationDto,
    @GetAuthUser() user: User,
  ): Promise<List<Notification>> {
    return this.notificationService.findMyNotice(query, user);
  }

  @UserAuth()
  @ApiOperation({ summary: 'Find one notice' })
  @Get('my/:id')
  findOneNotice(
    @Param('id') id: string,
    @GetAuthUser() user: User,
    @I18n() i18n: I18nContext,
  ): Promise<Notification> {
    return this.notificationService.findOneNotice(+id, user, i18n.lang);
  }

  @UserAuth()
  @ApiOperation({ summary: 'Read one notice' })
  @Post('read')
  readNotice(
    @Body() readNotificationDto: ReadNotificationDto,
    @GetAuthUser() user: User,
    @I18n() i18n: I18nContext,
  ): Promise<Notification> {
    return this.notificationService.readNotice(
      readNotificationDto,
      user,
      i18n.lang,
    );
  }

  @UserAuth()
  @ApiOperation({ summary: 'Read all my notice' })
  @Post('readAll')
  readAllNotice(@GetAuthUser() user: User): Promise<UpdateResult> {
    return this.notificationService.readAllNotice(user);
  }

  @UserAuth()
  @ApiOperation({ summary: 'Delete multi my notice' })
  @Delete('prune')
  removeMultiNotice(
    @Body() deleteMultiNotificationDto: DeleteMultiNotificationDto,
    @GetAuthUser() user: User,
  ): Promise<DeleteResult> {
    return this.notificationService.removeMultiNotice(
      deleteMultiNotificationDto,
      user,
    );
  }

  @UserAuth()
  @ApiOperation({ summary: 'Delete all my notice' })
  @Delete('pruneAll')
  removeAllNotice(@GetAuthUser() user: User): Promise<DeleteResult> {
    return this.notificationService.removeAllNotice(user);
  }

  @UserAuth()
  @ApiOperation({ summary: 'Delete one notice' })
  @Delete(':id')
  remove(
    @Param('id') id: string,
    @GetAuthUser() user: User,
    @I18n() i18n: I18nContext,
  ): Promise<DeleteResult> {
    return this.notificationService.removeNotice(+id, user, i18n.lang);
  }
}
