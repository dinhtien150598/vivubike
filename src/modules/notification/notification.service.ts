import { getRepository } from '@common/utils/legacy-repository';
import { DeviceService } from '@modules/device/device.service';
import User from '@modules/user/entities/user.entity';
import { UserService } from '@modules/user/user.service';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectEntityManager, InjectRepository } from '@nestjs/typeorm';
import { removeSpecialCharacters } from '@common/utils/common';
import { List } from '@common/utils/list-response';
import { OrderBy } from '@common/utils/order-by';
import { pageParams, toList } from '@common/utils/pagination';
import {
  BatchResponse,
  getMessaging,
  MessagingTopicManagementResponse,
} from 'firebase-admin/messaging';
import { difference, lowerCase, trim, uniqBy } from 'lodash';
import { I18nService } from 'nestjs-i18n';
import {
  DeleteResult,
  EntityManager,
  FindOperator,
  In,
  Raw,
  Repository,
  UpdateResult,
} from 'typeorm';
import { SocketGateway } from '@shared/socket/socket.gateway';
import { CreateNotificationDto } from './dto/notification/create-notification.dto';
import { DeleteMultiNotificationDto } from './dto/notification/delete-multi-notification.dto';
import {
  ListNotificationDto,
  SortByNotification,
} from './dto/notification/list-notification.dto';
import { ReadNotificationDto } from './dto/notification/read-notification.dto';
import { SendTestDto, SocketTestDto } from './dto/send-test.dto';
import { CreateNoticeTemplateDto } from './dto/template/create-template.dto';
import {
  ListTemplateDto,
  SortByTemplate,
} from './dto/template/list-template.dto';
import { UpdateTemplateDto } from './dto/template/update-template.dto';
import { CreateTopicDto } from './dto/topic/create-topic.dto';
import { ListTopicDto, SortByTopic } from './dto/topic/list-topic.dto';
import { UpdateTopicDto } from './dto/topic/update-topic.dto';
import { UpdateNotiCoundReqDto } from './dto/update-noti-count-req.dto';
import NotificationCountRequest from './entities/notification-count-request.entity';
import Notification from './entities/notification.entity';
import Template, {
  TemplateTypes,
} from './entities/notificationTemplate.entity';
import Topic from './entities/notificationTopic.entity';
import { NotiType, Topics } from './notification.constant';

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    @InjectRepository(Notification)
    private notificationRepository: Repository<Notification>,
    @InjectRepository(Template)
    private templateRepository: Repository<Template>,
    @InjectRepository(Topic)
    private topicRepository: Repository<Topic>,
    @InjectRepository(NotificationCountRequest)
    private notiCountRequestRepo: Repository<NotificationCountRequest>,
    private readonly i18n: I18nService,
    private readonly userService: UserService,
    private readonly deviceService: DeviceService,
    @InjectEntityManager() private readonly entityManager: EntityManager,
    private readonly socketGateway: SocketGateway,
  ) {}

  async initTopicNoti(): Promise<void> {
    /**
     * Init @Topic
     */
    await Promise.all(
      Object.values(Topics).map(async (name: string) => {
        const topic: Topic = await this.topicRepository.findOne({
          where: { name },
        });

        if (!topic) {
          const nTopic: Topic = new Topic();

          nTopic.name = name;
          nTopic.deleteable = false;

          await this.topicRepository.save(nTopic);
        }
      }),
    );
  }

  /**
   * Notification templates, admin manage
   */

  async createTemplate({
    title,
    content,
    type,
    topicIds = [],
    userIds = [],
  }: CreateNoticeTemplateDto): Promise<Template> {
    const nTemplate: Template = new Template();

    nTemplate.title = trim(title);
    nTemplate.content = content;
    nTemplate.type = type;

    if (type === TemplateTypes.TOPIC) {
      const setTopicIds: number[] = [...new Set(topicIds)];

      const topics: Topic[] = await Promise.all(
        setTopicIds.map(
          async (topicId: number) =>
            await this.topicRepository.findOne({
              where: { id: topicId },
            }),
        ),
      );

      nTemplate.topics = topics.filter((topic: Topic) => !!topic);
    }

    if (type === TemplateTypes.USER) {
      const setUserIds: number[] = [...new Set(userIds)];

      const users: User[] = await Promise.all(
        setUserIds.map(
          async (userId: number) =>
            await this.userService.findByCondition({ id: userId }),
        ),
      );

      nTemplate.users = users.filter((user: User) => !!user);
    }

    return await this.templateRepository.save(nTemplate);
  }

  async findTemplate(query: ListTemplateDto): Promise<List<Template>> {
    const {
      sortBy = SortByTemplate.ID,
      orderBy = OrderBy.ASC,
      type,
      title,
    } = query;

    const { page, limit, skip } = pageParams(query);

    const filters: {
      type?: TemplateTypes;
      title?: FindOperator<string>;
    } = {};

    const nTitle: string = trim(title);

    if (nTitle) {
      filters.title = Raw((alias: string) => `LOWER(${alias}) Like :value`, {
        value: `%${lowerCase(nTitle)}%`,
      });
    }

    if (type) {
      filters.type = type;
    }

    const [data, total]: [Template[], number] =
      await this.templateRepository.findAndCount({
        where: filters,
        order: { [sortBy]: orderBy },
        take: limit,
        skip,
      });

    return toList([data, total], page, limit);
  }

  async findOneTemplate(id: number, lang: string): Promise<Template> {
    const template: Template = await this.templateRepository.findOne({
      where: { id },
      relations: ['users', 'topics'],
    });

    if (!template) {
      const message: string = await this.i18n.t(
        'notification.template.notFound',
        {
          lang,
        },
      );

      throw new BadRequestException(message);
    }

    return template;
  }

  async updateTemplate(
    id: number,
    { title, content, type, userIds, topicIds }: UpdateTemplateDto,
    lang: string,
  ): Promise<Template> {
    const template: Template = await this.findOneTemplate(id, lang);

    template.title = trim(title);
    template.content = content;
    template.type = type;

    if (type === TemplateTypes.TOPIC) {
      const setTopicIds: number[] = [...new Set(topicIds)];

      const topics: Topic[] = await Promise.all(
        setTopicIds.map(
          async (topicId: number) =>
            await this.topicRepository.findOne({
              where: { id: topicId },
            }),
        ),
      );

      template.topics = topics.filter((topic: Topic) => !!topic);
    }

    if (type === TemplateTypes.USER) {
      const setUserIds: number[] = [...new Set(userIds)];

      const users: User[] = await Promise.all(
        setUserIds.map(
          async (userId: number) =>
            await this.userService.findByCondition({ id: userId }),
        ),
      );

      template.users = users.filter((user: User) => !!user);
    }

    return await this.templateRepository.save(template);
  }

  async removeTemplate(id: number, lang: string): Promise<DeleteResult> {
    await this.findOneTemplate(id, lang);

    return await this.templateRepository.delete(id);
  }

  // =========== api =================
  // [POST - /notification/sendTest]
  async sendNoticeTest(payloadNoti: SendTestDto) {
    const { fcmToken, notiType, payload, body, title } = payloadNoti;

    const payloadData = {
      ...payload,
      notiType: notiType || null,
    };

    await this.sendNotiToMultipleDevice({
      token: fcmToken,
      payloadData,
      title,
      body,
    });
  }

  // [GET - /notification/noti-count-request]
  async notiCountRequest() {
    let noti = await this.notiCountRequestRepo.findOne({ where: {} });
    if (!noti) {
      const nNoti = new NotificationCountRequest();
      nNoti.count_req_user_kyc = 0;
      nNoti.count_req_user_report = 0;

      noti = await this.notiCountRequestRepo.save(nNoti);
    }

    return noti;
  }

  async updateNotiCountRequest(id: number, payload: UpdateNotiCoundReqDto) {
    try {
      let noti = await this.notiCountRequestRepo.findOne({ where: { id } });
      if (!noti) throw new BadRequestException();
      const { notiType, count_req_user_kyc, count_req_user_report } = payload;
      if (notiType === NotiType.USER_KYC) {
        const remainingCountReq =
          noti.count_req_user_kyc - count_req_user_kyc > 0
            ? noti.count_req_user_kyc - count_req_user_kyc
            : 0;
        noti.count_req_user_kyc = remainingCountReq;

        noti = await this.notiCountRequestRepo.save(noti);
      }
      if (notiType === NotiType.USER_REPORT) {
        const newCount = count_req_user_report || 0;
        const remainingCountReq =
          noti.count_req_user_report - newCount > 0
            ? noti.count_req_user_report - newCount
            : 0;
        noti.count_req_user_report = remainingCountReq;

        noti = await this.notiCountRequestRepo.save(noti);
      }

      return noti;
    } catch (error) {
      console.log('🛑️ ~ Errors updateNotiCountRequest', error);
    }
  }

  async testSocket(payload: SocketTestDto) {
    const { notiType } = payload;
    return await this.socketGateway.emitUpdateNotiCount(notiType);
  }

  // ============func===============
  async sendNotiToMultipleDevice(payload: {
    title?: string;
    body?: string;
    token: string | string[];
    priority?: 'high' | 'normal' | '5' | '10';
    expiration?: string;
    badge?: string;
    sound?: 'default';
    payloadData: Record<string, any>;
    ctx?: string;
  }) {
    const {
      body = '',
      token,
      title = '',
      payloadData,
      priority = 'high',
      badge = '1',
      sound = 'default',
      ctx,
    } = payload;
    const payloadJson = JSON.stringify(payloadData);

    await getMessaging()
      .sendEachForMulticast({
        tokens: Array.isArray(token) ? token : [token],
        notification: {
          title: title,
          body: body,
        },
        data: {
          payload: payloadJson,
        },
        apns: {
          payload: {
            aps: {
              badge: Number(badge),
              sound: sound,
            },
          },
        },
      })
      .catch((err) => {
        console.log('[sendNotiToMultipleDevice]🛑️ ~ Errors ', err);
      });
  }

  async sendNotiUserKyc(payload: {
    userId: number;
    fcmToken: string | string[];
    title: string;
    body: string;
    noti: NotificationCountRequest;
  }) {
    const { body, fcmToken, title, userId } = payload;

    let noti = payload.noti;
    noti.count_req_user_kyc = noti.count_req_user_kyc + 1;
    noti = await this.notiCountRequestRepo.save(noti);

    await this.sendNotiToMultipleDevice({
      token: fcmToken,
      payloadData: { userId, notiType: NotiType.USER_KYC },
      body,
      title,
    });
  }

  async sendNotiUserReport(payload: {
    fcmToken: string | string[];
    title: string;
    body: string;
    noti: NotificationCountRequest;
  }) {
    const { body, fcmToken, title } = payload;

    let noti = payload.noti;
    noti.count_req_user_report = noti.count_req_user_report + 1;
    noti = await this.notiCountRequestRepo.save(noti);

    await this.sendNotiToMultipleDevice({
      token: fcmToken,
      payloadData: { notiType: NotiType.USER_REPORT },
      body,
      title,
    });
  }

  async sendNotice(
    templateId: number,
    lang: string,
  ): Promise<BatchResponse | string[]> {
    const template: Template = await this.findOneTemplate(templateId, lang);

    let response: BatchResponse | string[];
    let notices: Notification[] = [];
    let users: User[] = [];
    switch (template.type) {
      case TemplateTypes.USER:
        const registrationTokens: string[] = (
          await Promise.all(
            template.users.map(
              async (user: User) =>
                await this.deviceService.findFcmByUser(user.id),
            ),
          )
        ).flat();

        if (registrationTokens.length > 0) {
          response = await getMessaging().sendEachForMulticast({
            notification: { title: template.title, body: template.content },
            tokens: registrationTokens,
          });
        }

        users = template.users;
        break;
      case TemplateTypes.TOPIC:
        response = await Promise.all(
          template.topics.map(async (t: Topic) => {
            // firebase-admin 14 removed sendToTopic — `send` with a topic
            // message returns the message id.
            const send: string = await getMessaging().send({
              topic: t.name,
              notification: {
                title: template.title,
                body: template.content,
              },
            });
            if (t.name === Topics.ALL) {
              users = await getRepository(User).find({});
            } else {
              const topic: Topic = await this.topicRepository.findOne({
                where: { id: t.id },
                relations: ['users'],
              });

              users = [...users, ...topic.users];
            }

            return send;
          }),
        );
        break;
      default:
        break;
    }

    notices = uniqBy(users, 'id').map((user: User) => {
      const nNotice: Notification = new Notification();

      nNotice.title = template.title;
      nNotice.content = template.content;
      nNotice.user = user;

      return nNotice;
    });

    if (notices.length > 0) {
      await this.notificationRepository.save(notices);
    }

    return response;
  }

  async sendNoticeToUser({
    title,
    content,
    tokens,
    user,
  }: {
    title: string;
    content: string;
    tokens: string[];
    user: User;
  }) {
    let response: BatchResponse;

    if (tokens.length > 0) {
      response = await getMessaging().sendEachForMulticast({
        notification: { title, body: content },
        tokens,
      });
    }

    // const nNotice: Notification = new Notification();

    // nNotice.title = title;
    // nNotice.content = content;
    // nNotice.user = user;

    // await this.notificationRepository.save(nNotice);

    // return response;
  }

  /**
   * Notification Topics, admin manage
   */

  verifyFcmToken(fcmToken: string): Promise<boolean> {
    return new Promise(async (resolve) => {
      return getMessaging()
        .send(
          {
            token: fcmToken,
          },
          true,
        )
        .then(() => resolve(true))
        .catch((error: Error) => {
          resolve(false);
        });
    });
  }

  async subcribeToTopic(
    fcmToken: string,
    topic: string,
  ): Promise<MessagingTopicManagementResponse> {
    return this.verifyFcmToken(fcmToken).then((valid: boolean) => {
      if (valid) {
        return getMessaging().subscribeToTopic(fcmToken, topic);
      }
    });
  }

  async unsubscribeFromTopic(
    fcmToken: string,
    topic: string,
  ): Promise<MessagingTopicManagementResponse> {
    return this.verifyFcmToken(fcmToken).then((valid: boolean) => {
      if (valid) {
        return getMessaging().unsubscribeFromTopic(fcmToken, topic);
      }
    });
  }

  async createTopic(
    { name: nName, description, userIds }: CreateTopicDto,
    lang: string,
  ): Promise<Topic> {
    const name: string = removeSpecialCharacters(nName, 'upper');

    if (!name) {
      const message: string = await this.i18n.t(
        'notification.topic.nameInvalid',
        { lang },
      );

      throw new BadRequestException(message);
    }

    const defaultTopics: string[] = Object.values(Topics);
    const isNameForbid: boolean = defaultTopics.includes(name);

    const topic: Topic = await this.topicRepository.findOne({
      where: { name },
    });

    if (isNameForbid || topic) {
      const message: string = await this.i18n.t('notification.topic.existed', {
        lang,
      });

      throw new BadRequestException(message);
    }

    const nTopic: Topic = new Topic();

    nTopic.name = name;
    nTopic.description = description;

    const setUserIds: number[] = [...new Set(userIds)];

    const users: User[] = await Promise.all(
      setUserIds.map(
        async (userId: number) =>
          await this.userService.findByCondition({ id: userId }),
      ),
    );

    nTopic.users = users.filter((user: User) => !!user);

    const create: Topic = await this.topicRepository.save(nTopic);

    const registrationTokens: string[] = (
      await Promise.all(
        setUserIds.map(
          async (userId: number) =>
            await this.deviceService.findFcmByUser(userId),
        ),
      )
    ).flat();

    if (registrationTokens.length > 0) {
      await getMessaging().subscribeToTopic(registrationTokens, name);
    }

    return create;
  }

  async findTopic(query: ListTopicDto): Promise<List<Topic>> {
    const { sortBy = SortByTopic.ID, orderBy = OrderBy.ASC, name } = query;

    const { page, limit, skip } = pageParams(query);

    const filters: {
      name?: FindOperator<string>;
    } = {};

    const nName: string = trim(name);

    if (nName) {
      filters.name = Raw((alias: string) => `LOWER(${alias}) Like :value`, {
        value: `%${lowerCase(nName)}%`,
      });
    }

    const [data, total]: [Topic[], number] =
      await this.topicRepository.findAndCount({
        where: filters,
        order: { [sortBy]: orderBy },
        take: limit,
        skip,
      });

    return toList([data, total], page, limit);
  }

  async findOneTopic(id: number, lang: string): Promise<Topic> {
    const topic: Topic = await this.topicRepository.findOne({
      where: { id },
      relations: ['users', 'templates'],
    });

    if (!topic) {
      const message: string = await this.i18n.t('notification.topic.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    return topic;
  }

  async findTopicByUser(user: User): Promise<Topic[]> {
    return await this.topicRepository
      .createQueryBuilder('topic')
      .leftJoinAndSelect('topic.users', 'users')
      .where('users.id = :id', { id: user.id })
      .getMany();
  }

  async updateTopic(
    id: number,
    { name: nName, description, userIds }: UpdateTopicDto,
    lang: string,
  ): Promise<Topic> {
    const name: string = removeSpecialCharacters(nName, 'upper');

    if (!name) {
      const message: string = await this.i18n.t(
        'notification.topic.nameInvalid',
        { lang },
      );

      throw new BadRequestException(message);
    }

    const defaultTopics: string[] = Object.values(Topics);
    const isNameForbid: boolean = defaultTopics.includes(name);

    const topic: Topic = await this.findOneTopic(id, lang);
    const isTopicDefault: boolean = defaultTopics.includes(topic.name);
    const isRename: boolean = topic.name !== name;

    if (isTopicDefault && isRename) {
      const message: string = await this.i18n.t(
        'notification.topic.changeNameDefault',
        {
          lang,
        },
      );

      throw new BadRequestException(message);
    }

    if (isNameForbid && !isTopicDefault) {
      const message: string = await this.i18n.t('notification.topic.unique', {
        lang,
        args: { topicName: name },
      });

      throw new BadRequestException(message);
    }

    const setUserIds: number[] = [...new Set(userIds)];
    const oldUserIds: number[] = topic.users.map((user: User) => user.id);
    const userIdsUnsubscribe: number[] = isRename
      ? oldUserIds
      : difference(oldUserIds, setUserIds);

    if (topic.name !== Topics.ALL) {
      const users: User[] = await Promise.all(
        setUserIds.map(
          async (userId: number) =>
            await this.userService.findByCondition({ id: userId }),
        ),
      );

      topic.users = users.filter((user: User) => !!user);

      // Unsubscribe user token not to be selected
      const registrationTokensUnsubscribe: string[] = (
        await Promise.all(
          userIdsUnsubscribe.map(
            async (userId: number) =>
              await this.deviceService.findFcmByUser(userId),
          ),
        )
      ).flat();

      if (registrationTokensUnsubscribe.length > 0) {
        await getMessaging().unsubscribeFromTopic(
          registrationTokensUnsubscribe,
          topic.name,
        );
      }

      // Subscribe new user token to topic
      const registrationTokens: string[] = (
        await Promise.all(
          setUserIds.map(
            async (userId: number) =>
              await this.deviceService.findFcmByUser(userId),
          ),
        )
      ).flat();

      if (registrationTokens.length > 0) {
        await getMessaging().subscribeToTopic(registrationTokens, name);
      }
    }

    if (!isNameForbid && topic.deleteable) {
      topic.name = name;
    }

    topic.description = description;

    return await this.topicRepository.save(topic);
  }

  async removeTopic(id: number, lang: string): Promise<any> {
    const topic: Topic = await this.findOneTopic(id, lang);

    if (!topic.deleteable) {
      const message: string = await this.i18n.t(
        'notification.topic.deleteable',
        {
          lang,
          args: { topicName: topic.name },
        },
      );

      throw new BadRequestException(message);
    }

    const response: DeleteResult = await this.topicRepository.delete(id);

    const registrationTokens: string[] = (
      await Promise.all(
        topic.users.map(
          async (user: User) => await this.deviceService.findFcmByUser(user.id),
        ),
      )
    ).flat();

    if (registrationTokens.length > 0) {
      await getMessaging().unsubscribeFromTopic(registrationTokens, topic.name);
    }

    return response;
  }

  /**
   * Notification of user
   */

  async createNotice(
    { title, content }: CreateNotificationDto,
    user: User,
  ): Promise<Notification> {
    const notification: Notification = new Notification();

    notification.title = trim(title);
    notification.content = content;
    notification.user = user;

    return await this.notificationRepository.save(notification);
  }

  async findMyNotice(
    query: ListNotificationDto,
    user: User,
  ): Promise<List<Notification>> {
    const { sortBy = SortByNotification.ID, orderBy = OrderBy.ASC } = query;

    const { page, limit, skip } = pageParams(query);

    const filters: {
      user: Record<string, number>;
    } = {
      user: { id: user.id },
    };

    const [data, total]: [Notification[], number] =
      await this.notificationRepository.findAndCount({
        where: filters,
        order: { [sortBy]: orderBy },
        take: limit,
        skip,
      });

    return toList([data, total], page, limit);
  }

  async findOneNotice(
    id: number,
    user: User,
    lang: string,
  ): Promise<Notification> {
    const notification: Notification =
      await this.notificationRepository.findOne({
        where: { id, user: { id: user.id } },
      });

    if (!notification) {
      const message: string = await this.i18n.t('notification.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    return notification;
  }

  async readNotice(
    { id }: ReadNotificationDto,
    user: User,
    lang: string,
  ): Promise<Notification> {
    const notification = await this.findOneNotice(id, user, lang);

    notification.isRead = true;

    return await this.notificationRepository.save(notification);
  }

  async readAllNotice(user: User): Promise<UpdateResult> {
    return await this.notificationRepository.update(
      { user: { id: user.id } },
      { isRead: true },
    );
  }

  async removeNotice(
    id: number,
    user: User,
    lang: string,
  ): Promise<DeleteResult> {
    await this.findOneNotice(id, user, lang);

    return await this.notificationRepository.delete(id);
  }

  async removeMultiNotice(
    { ids }: DeleteMultiNotificationDto,
    user: User,
  ): Promise<DeleteResult> {
    const setIds: number[] = [...new Set(ids)];

    return await this.notificationRepository.delete({
      id: In(setIds),
      user: { id: user.id },
    });
  }

  async removeAllNotice(user: User): Promise<DeleteResult> {
    return await this.notificationRepository.delete({ user: { id: user.id } });
  }
}
