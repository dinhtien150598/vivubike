import { getRepository } from '@common/utils/legacy-repository';
import User from '@modules/user/entities/user.entity';
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectEntityManager, InjectRepository } from '@nestjs/typeorm';
import { List } from '@common/utils/list-response';
import { OrderBy } from '@common/utils/order-by';
import { pageParams, toList } from '@common/utils/pagination';
import * as dayjs from 'dayjs';
import { lowerCase, toLower, trim } from 'lodash';
import { I18nService } from 'nestjs-i18n';
import {
  DeleteResult,
  EntityManager,
  FindOperator,
  In,
  IsNull,
  Not,
  QueryRunner,
  Raw,
  Repository,
} from 'typeorm';
import { v4 as uuid } from 'uuid';
import { CouponApplicable, CouponStatus } from './coupon.constant';
import { MyCouponDto } from './dto/coupon/my-coupon.dto';
import { CreateTemplateDto } from './dto/template/create-template.dto';
import {
  ListTemplateDto,
  SortByTemplate,
} from './dto/template/list-template.dto';
import { SendCouponDto } from './dto/template/send-coupon.dto';
import { UpdateTemplateDto } from './dto/template/update-template.dto';
import Coupon from './entities/coupon.entity';
import Template from './entities/couponTemplate.entity';

@Injectable()
export class CouponService {
  constructor(
    @InjectRepository(Template)
    private templateRepository: Repository<Template>,
    @InjectRepository(Coupon)
    private couponRepository: Repository<Coupon>,
    private readonly i18n: I18nService,
    @InjectEntityManager()
    private entityManager: EntityManager,
  ) {}

  /**
   * Coupon templates, Admin management
   */

  async createTemplate(
    {
      title,
      description,
      code,
      startTime,
      endTime,
      userIds,
      applicable,
      discount,
      status,
    }: CreateTemplateDto,
    lang: string,
  ): Promise<Template> {
    const trimTitle: string = trim(title);

    if (!trimTitle) {
      const message: string = await this.i18n.t(
        'coupon.template.titleRequired',
        {
          lang,
        },
      );

      throw new BadRequestException(message);
    }

    const trimCode: string = trim(code);

    const nCode: string = trimCode ? trimCode : uuid();

    if (trimCode.length > 0) {
      const findByCode: Template = await this.templateRepository.findOne({
        withDeleted: true,
        where: { code: trimCode },
      });

      if (findByCode) {
        const message: string = await this.i18n.t(
          'coupon.template.codeExisted',
          {
            lang,
          },
        );

        throw new BadRequestException(message);
      }
    }

    const nStartTime: string = dayjs(startTime).toISOString();
    const nEndTime: string = dayjs(endTime).toISOString();

    const isStartGreaterEnd = dayjs(nStartTime).isAfter(nEndTime);
    const isSameTime = dayjs(nStartTime).isSame(nEndTime);

    if (isStartGreaterEnd || isSameTime) {
      const message: string = await this.i18n.t(
        'coupon.template.startTimeGreaterEnd',
        {
          lang,
        },
      );

      throw new BadRequestException(message);
    }

    let users: User[] = [];

    if (applicable === CouponApplicable.ALL) {
      users = await getRepository(User).find({
        where: { deletedAt: IsNull() },
      });
    }

    if (applicable === CouponApplicable.USER) {
      const setUserIds: number[] = [...new Set(userIds)];

      users = await getRepository(User).find({
        where: {
          id: In(setUserIds),
          deletedAt: IsNull(),
        },
      });
    }

    const template: Template = new Template();

    template.title = trimTitle;
    template.description = trim(description);
    template.code = nCode;
    template.discount = discount;
    template.startTime = dayjs(nStartTime).toDate();
    template.endTime = dayjs(nEndTime).toDate();
    template.applicable = applicable;
    template.status = status;
    template.users = users.filter((user: User) => !!user);

    return await this.templateRepository.save(template);
  }

  async findTemplate(query: ListTemplateDto): Promise<List<Template>> {
    const {
      sortBy = SortByTemplate.CREATED_AT,
      orderBy = OrderBy.DESC,
      applicable,
      status,
      title,
    } = query;

    const { page, limit, skip } = pageParams(query);

    const filters: {
      applicable?: CouponApplicable;
      status?: CouponStatus;
      title?: FindOperator<string>;
    } = {};

    const nTitle: string = trim(title);

    if (nTitle) {
      filters.title = Raw((alias: string) => `LOWER(${alias}) Like :value`, {
        value: `%${toLower(nTitle)}%`,
      });
    }

    if (applicable) {
      filters.applicable = applicable;
    }

    if (status) {
      filters.status = status;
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
      relations: ['users'],
    });

    if (!template) {
      const message: string = await this.i18n.t('coupon.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    return template;
  }

  async sendCoupon({ id }: SendCouponDto, lang: string): Promise<Coupon[]> {
    const template: Template = await this.findOneTemplate(id, lang);

    if (template.status === CouponStatus.INACTIVE) {
      const message: string = await this.i18n.t('coupon.template.inactive', {
        lang,
      });

      throw new BadRequestException(message);
    }

    const coupons: Coupon[] = template.users
      .map((user: User) => {
        if (user.deletedAt) return null;

        const nCoupon: Coupon = new Coupon();

        nCoupon.title = template.title;
        nCoupon.description = template.description;
        nCoupon.code = template.code;
        nCoupon.discount = template.discount;
        nCoupon.startTime = template.startTime;
        nCoupon.endTime = template.endTime;
        nCoupon.user = user;

        return nCoupon;
      })
      .filter((coupon: Coupon) => !!coupon);

    const queryRunner: QueryRunner =
      this.entityManager.connection.createQueryRunner();

    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      await queryRunner.manager.save(coupons);

      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();

      throw error;
    } finally {
      await queryRunner.release();
    }

    return coupons;
  }

  async updateTemplate(
    id: number,
    {
      title,
      description,
      code,
      startTime,
      endTime,
      userIds,
      applicable,
      discount,
      status,
    }: UpdateTemplateDto,
    lang: string,
  ): Promise<Template> {
    const template: Template = await this.templateRepository.findOne({
      where: { id },
    });

    if (!template) {
      const message: string = await this.i18n.t('coupon.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    const trimTitle: string = trim(title);

    if (!trimTitle) {
      const message: string = await this.i18n.t(
        'coupon.template.titleRequired',
        {
          lang,
        },
      );

      throw new BadRequestException(message);
    }

    const trimCode: string = trim(code);

    const nCode: string = trimCode ? trimCode : uuid();

    if (trimCode.length > 0) {
      const findByCode: Template = await this.templateRepository.findOne({
        withDeleted: true,
        where: { code: trimCode, id: Not(template.id) },
      });

      if (findByCode) {
        const message: string = await this.i18n.t(
          'coupon.template.codeExisted',
          {
            lang,
          },
        );

        throw new BadRequestException(message);
      }
    }

    const nStartTime: string = dayjs(startTime).toISOString();
    const nEndTime: string = dayjs(endTime).toISOString();

    const isStartGreaterEnd = dayjs(nStartTime).isAfter(nEndTime);
    const isSameTime = dayjs(nStartTime).isSame(nEndTime);

    if (isStartGreaterEnd || isSameTime) {
      const message: string = await this.i18n.t(
        'coupon.template.startTimeGreaterEnd',
        {
          lang,
        },
      );

      throw new BadRequestException(message);
    }

    let users: User[] = [];

    if (applicable === CouponApplicable.ALL) {
      users = await getRepository(User).find({
        where: { deletedAt: IsNull() },
      });
    }

    if (applicable === CouponApplicable.USER) {
      const setUserIds: number[] = [...new Set(userIds)];

      users = await getRepository(User).find({
        where: {
          id: In(setUserIds),
          deletedAt: IsNull(),
        },
      });
    }

    template.title = trimTitle;
    template.description = trim(description);
    template.code = nCode;
    template.discount = discount;
    template.startTime = dayjs(nStartTime).toDate();
    template.endTime = dayjs(nEndTime).toDate();
    template.applicable = applicable;
    template.status = status;
    template.users = users.filter((user: User) => !!user);

    return await this.templateRepository.save(template);
  }

  async remove(id: number, lang: string): Promise<DeleteResult> {
    const template: Template = await this.templateRepository.findOne({
      where: { id },
    });

    if (!template) {
      const message: string = await this.i18n.t('coupon.template.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    return await this.templateRepository.update(id, { deletedAt: dayjs() });
  }

  /**
   * Coupon of user
   */

  async myCoupon(query: MyCouponDto, user: User): Promise<List<Coupon>> {
    const { page, limit, skip } = pageParams(query);

    const [data, total]: [Coupon[], number] =
      await this.couponRepository.findAndCount({
        where: { user: { id: user.id } },
        order: { id: OrderBy.DESC },
        take: limit,
        skip,
      });

    return toList([data, total], page, limit);
  }

  async findOneCoupon(id: number, lang: string): Promise<Coupon> {
    const coupon: Coupon = await this.couponRepository.findOne({
      where: { id },
    });

    if (!coupon) {
      const message: string = await this.i18n.t('coupon.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    return coupon;
  }
}
