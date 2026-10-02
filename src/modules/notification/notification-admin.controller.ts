import { AdminAuth } from '@common/decorators/admin-auth.decorator';
import { NotificationApis } from '@common/constants/api.constant';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { List } from '@common/utils/list-response';
import { BatchResponse } from 'firebase-admin/messaging';
import { I18n, I18nContext } from 'nestjs-i18n';
import { DeleteResult } from 'typeorm';
import { SendTestDto, SocketTestDto } from './dto/send-test.dto';
import { CreateNoticeTemplateDto } from './dto/template/create-template.dto';
import { ListTemplateDto } from './dto/template/list-template.dto';
import { SendNotificationDto } from './dto/template/send-notice.dto';
import { UpdateTemplateDto } from './dto/template/update-template.dto';
import { CreateTopicDto } from './dto/topic/create-topic.dto';
import { ListTopicDto } from './dto/topic/list-topic.dto';
import { UpdateTopicDto } from './dto/topic/update-topic.dto';
import Template from './entities/notificationTemplate.entity';
import Topic from './entities/notificationTopic.entity';
import { NotificationService } from './notification.service';

@ApiTags('admin/notifications')
@Controller('admin/notifications')
export class NotificationAdminController {
  constructor(private readonly notificationService: NotificationService) {}

  /**
   * Notification delivery
   */

  @AdminAuth(NotificationApis.SEND_NOTICE)
  @ApiOperation({
    summary: 'Send notice, role ADMIN or role have permission SEND_NOTICE',
  })
  @Post('send')
  sendNotice(
    @Body() sendNotificationDto: SendNotificationDto,
    @I18n() i18n: I18nContext,
  ): Promise<BatchResponse | string[]> {
    return this.notificationService.sendNotice(
      sendNotificationDto.id,
      i18n.lang,
    );
  }

  @AdminAuth(NotificationApis.SEND_NOTICE)
  @ApiOperation({ summary: 'Send a test notice' })
  @Post('send-test')
  sendNoticeTest(@Body() payload: SendTestDto) {
    return this.notificationService.sendNoticeTest(payload);
  }

  @AdminAuth()
  @ApiOperation({ summary: 'Emit a test event through the socket server' })
  @Post('test-socket')
  testSocket(@Body() payload: SocketTestDto) {
    return this.notificationService.testSocket(payload);
  }

  /**
   * Notification Template
   */

  @AdminAuth(NotificationApis.ADD_TEMPLATE)
  @ApiOperation({
    summary:
      'Create a template, role ADMIN or role have permission ADD_TEMPLATE',
  })
  @Post('templates')
  createTemplate(
    @Body() createTemplateDto: CreateNoticeTemplateDto,
  ): Promise<Template> {
    return this.notificationService.createTemplate(createTemplateDto);
  }

  @AdminAuth(NotificationApis.VIEW_TEMPLATE)
  @ApiOperation({
    summary:
      'Find all template, role ADMIN or role have permission VIEW_TEMPLATE',
  })
  @Get('templates')
  findTemplate(@Query() query: ListTemplateDto): Promise<List<Template>> {
    return this.notificationService.findTemplate(query);
  }

  @AdminAuth(NotificationApis.VIEW_TEMPLATE)
  @ApiOperation({
    summary:
      'Find a template, role ADMIN or role have permission VIEW_TEMPLATE',
  })
  @Get('templates/:id')
  findOneTemplate(
    @Param('id') id: string,
    @I18n() i18n: I18nContext,
  ): Promise<Template> {
    return this.notificationService.findOneTemplate(+id, i18n.lang);
  }

  @AdminAuth(NotificationApis.EDIT_TEMPLATE)
  @ApiOperation({
    summary:
      'Update a template, role ADMIN or role have permission EDIT_TEMPLATE',
  })
  @Put('templates/:id')
  updateTemplate(
    @Param('id') id: string,
    @Body() updateTemplateDto: UpdateTemplateDto,
    @I18n() i18n: I18nContext,
  ): Promise<Template> {
    return this.notificationService.updateTemplate(
      +id,
      updateTemplateDto,
      i18n.lang,
    );
  }

  @AdminAuth(NotificationApis.DELETE_TEMPLATE)
  @ApiOperation({
    summary:
      'Delete a template, role ADMIN or role have permission DELETE_TEMPLATE',
  })
  @Delete('templates/:id')
  removeTemplate(
    @Param('id') id: string,
    @I18n() i18n: I18nContext,
  ): Promise<DeleteResult> {
    return this.notificationService.removeTemplate(+id, i18n.lang);
  }

  /**
   * Notification Topic
   */

  @AdminAuth(NotificationApis.ADD_TOPIC)
  @ApiOperation({
    summary: 'Create a topic, role ADMIN or role have permission ADD_TOPIC',
  })
  @Post('topics')
  createTopic(
    @Body() createTopicDto: CreateTopicDto,
    @I18n() i18n: I18nContext,
  ): Promise<Topic> {
    return this.notificationService.createTopic(createTopicDto, i18n.lang);
  }

  @AdminAuth(NotificationApis.VIEW_TOPIC)
  @ApiOperation({
    summary: 'Find all topic, role ADMIN or role have permission VIEW_TOPIC',
  })
  @Get('topics')
  findTopic(@Query() query: ListTopicDto): Promise<List<Topic>> {
    return this.notificationService.findTopic(query);
  }

  @AdminAuth(NotificationApis.VIEW_TOPIC)
  @ApiOperation({
    summary: 'Find a topic, role ADMIN or role have permission VIEW_TOPIC',
  })
  @Get('topics/:id')
  findOneTopic(
    @Param('id') id: string,
    @I18n() i18n: I18nContext,
  ): Promise<Topic> {
    return this.notificationService.findOneTopic(+id, i18n.lang);
  }

  @AdminAuth(NotificationApis.EDIT_TOPIC)
  @ApiOperation({
    summary: 'Update a topic, role ADMIN or role have permission EDIT_TOPIC',
  })
  @Put('topics/:id')
  updateTopic(
    @Param('id') id: string,
    @Body() updateTopicDto: UpdateTopicDto,
    @I18n() i18n: I18nContext,
  ): Promise<Topic> {
    return this.notificationService.updateTopic(+id, updateTopicDto, i18n.lang);
  }

  @AdminAuth(NotificationApis.DELETE_TOPIC)
  @ApiOperation({
    summary: 'Delete a topic, role ADMIN or role have permission DELETE_TOPIC',
  })
  @Delete('topics/:id')
  removeTopic(
    @Param('id') id: string,
    @I18n() i18n: I18nContext,
  ): Promise<DeleteResult> {
    return this.notificationService.removeTopic(+id, i18n.lang);
  }
}
