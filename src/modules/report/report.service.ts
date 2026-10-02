import { getRepository } from '@common/utils/legacy-repository';
import Bicycle from '@modules/bicycle/entities/bicycle.entity';
import File from '@modules/file/entities/file.entity';
import { FileService } from '@modules/file/file.service';
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as dayjs from 'dayjs';
import { I18nService } from 'nestjs-i18n';
import {
  DeleteResult,
  EntityManager,
  QueryRunner,
  Repository,
  SelectQueryBuilder,
  UpdateResult,
} from 'typeorm';
import { SocketGateway } from '@shared/socket/socket.gateway';
import { List } from '@common/utils/list-response';
import { OrderBy } from '@common/utils/order-by';
import { pageParams, toList } from '@common/utils/pagination';
import { NotiType } from '../notification/notification.constant';
import { NotificationService } from '../notification/notification.service';
import User from '../user/entities/user.entity';
import { UserService } from '../user/user.service';
import { CreateReportIncidentDto } from './dto/create-report-incident.dto';
import { CreateReportDto } from './dto/create-report.dto';
import {
  ListReportIncidentByUserDto,
  SortReportIncidentByUser,
} from './dto/list-report-incident-by-user.dto';
import {
  ListReportIncidentDto,
  SortByReportIncident,
} from './dto/list-report-incident.dto';
import { UpdateReportIncidentDto } from './dto/update-report-incident.dto';
import ReportIncident from './entities/report-incident.entity';
import Report from './entities/report.entity';
import { IssueReport, SolveStatus } from './report.constant';

@Injectable()
export class ReportService {
  constructor(
    @InjectRepository(Report)
    private reportRepository: Repository<Report>,
    @InjectRepository(ReportIncident)
    private reportIncidentRepository: Repository<ReportIncident>,
    private readonly fileService: FileService,
    private readonly i18n: I18nService,
    private readonly notificationService: NotificationService,
    private readonly userService: UserService,
    private readonly socketGateway: SocketGateway,
  ) {}

  async create(
    { rent, user, overTime }: CreateReportDto,
    queryRunner: QueryRunner,
  ): Promise<Report> {
    const report: Report = new Report();

    report.user = user;
    report.rent = rent;
    report.overTime = overTime;

    return await queryRunner.manager.save(report);
  }

  async handleCreate(
    payload: {
      user: User;
      rentId: number;
      overTime: number;
    },
    transactionManager?: EntityManager,
  ) {
    const { overTime, rentId, user } = payload;

    const report = new Report();
    report.user = user;
    report.rentId = rentId;
    report.overTime = overTime;

    return transactionManager.getRepository(Report).save(report);
  }

  // report incident
  async createReportIncident(
    { bicycleId, issueType, imageIds, description }: CreateReportIncidentDto,
    user: User,
    lang: string,
  ): Promise<ReportIncident> {
    try {
      let reportIncident: ReportIncident = new ReportIncident();
      const bicycle: Bicycle = await getRepository(Bicycle)
        .createQueryBuilder('bicycle')
        .where('bicycle.id = :bId', { bId: bicycleId })
        .getOne();

      if (!bicycle) {
        const message: string = await this.i18n.t('bicycle.notFound', {
          lang,
        });

        throw new BadRequestException(message);
      }

      reportIncident.bicycle = bicycle;
      reportIncident.issueType = [...issueType];
      reportIncident.description = description;
      reportIncident.user = user;

      if (imageIds) {
        if (imageIds.length > 5) {
          const message: string = await this.i18n.t('file.notUpload5Images', {
            lang,
          });

          throw new BadRequestException(message);
        }

        const setImageIds: number[] = [...new Set(imageIds)];

        const lImage: File[] = await Promise.all(
          setImageIds.map(async (imageId) => {
            return await this.fileService.findOne(+imageId, lang);
          }),
        );

        // const image: File = await this.fileService.findOne(imageId, lang);
        reportIncident.images = lImage;
      }
      reportIncident = await this.reportIncidentRepository.save(reportIncident);

      // send socket noti
      this.socketGateway.emitUpdateNotiCount(NotiType.USER_REPORT);

      return reportIncident;
    } catch (error) {
      console.log('🛑️ ~ Errors [createReportIncident]', error);
      const message: string = await this.i18n.t('app.error', { lang });

      throw new BadRequestException(message);
    }
  }

  async findAllReportIncident({
    status,
    issueType,
    licensePlate,
    orderBy = OrderBy.ASC,
    page = 1,
    pageSize = 10,
    sortBy = SortByReportIncident.ID,
    id,
  }: ListReportIncidentDto): Promise<List<ReportIncident>> {
    const { page: nPage, limit, skip } = pageParams({ page, pageSize });

    let queryBuilder: SelectQueryBuilder<ReportIncident> =
      this.reportIncidentRepository
        .createQueryBuilder('reportIncident')
        .leftJoinAndSelect('reportIncident.bicycle', 'bicycle')
        .leftJoinAndSelect('bicycle.station', 'station')
        .leftJoinAndSelect('reportIncident.images', 'images')
        .leftJoinAndSelect('reportIncident.user', 'user');

    if (id) {
      queryBuilder = queryBuilder.andWhere('reportIncident.id = :rId', {
        rId: Number(id),
      });
    }

    if (status) {
      queryBuilder = queryBuilder.andWhere('reportIncident.status = :rSolved', {
        rSolved: status,
      });
    }

    if (licensePlate) {
      queryBuilder = queryBuilder.andWhere(
        'bicycle.licensePlate LIKE :lpBicycle',
        { lpBicycle: `%${licensePlate}%` },
      );
    }

    // issueType
    if (issueType) {
      let validType = true;
      let listReportType: string[];

      if (typeof issueType === 'string') {
        listReportType = [issueType];
      } else {
        listReportType = [...issueType];
      }

      listReportType.forEach((item: string) => {
        if (!Object.keys(IssueReport).includes(item)) validType = false;
      });

      if (!validType)
        throw new BadRequestException(
          `Invalid input type, value must in enum type: ${Object.keys(
            IssueReport,
          )}`,
        );

      queryBuilder = queryBuilder.andWhere(
        'reportIncident.issueType @> ARRAY[:...iReportType]',
        { iReportType: [...listReportType] },
      );
    }

    const [data, total]: [ReportIncident[], number] = await queryBuilder
      .take(limit)
      .skip(skip)
      .orderBy(`reportIncident.${sortBy}`, orderBy)
      .getManyAndCount();

    return toList([data, total], nPage, limit);
  }

  async findRIByUser(
    id: number,
    payload: ListReportIncidentByUserDto,
    lang: string,
  ): Promise<List<ReportIncident>> {
    const {
      sortBy = SortReportIncidentByUser.ID,
      orderBy = OrderBy.DESC,
      issueType,
      licensePlate,
      status,
      fromDate,
      toDate,
    } = payload;

    const { page, limit, skip } = pageParams(payload);

    let queryBuilder: SelectQueryBuilder<ReportIncident> =
      this.reportIncidentRepository
        .createQueryBuilder('reportIncident')
        .leftJoinAndSelect('reportIncident.bicycle', 'bicycle')
        .leftJoinAndSelect('bicycle.station', 'station')
        .leftJoinAndSelect('reportIncident.images', 'images')
        .leftJoinAndSelect('reportIncident.user', 'user')
        .where('user.id = :uId', { uId: id });

    if (status) {
      queryBuilder = queryBuilder.andWhere('reportIncident.status = :rSolved', {
        rSolved: status,
      });
    }

    if (licensePlate) {
      queryBuilder = queryBuilder.andWhere(
        'bicycle.licensePlate LIKE :lpBicycle',
        { lpBicycle: `%${licensePlate}%` },
      );
    }

    // issueType
    if (issueType) {
      let validType = true;
      let listReportType: string[];

      if (typeof issueType === 'string') {
        listReportType = [issueType];
      } else {
        listReportType = [...issueType];
      }

      listReportType.forEach((item: string) => {
        if (!Object.keys(IssueReport).includes(item)) validType = false;
      });

      if (!validType) {
        const message: string = await this.i18n.t(
          'reportIncident.reportTypeInvalid',
          { lang },
        );

        throw new BadRequestException(message);
      }

      queryBuilder = queryBuilder.andWhere(
        'reportIncident.issueType @> ARRAY[:...iReportType]',
        { iReportType: [...listReportType] },
      );
    }

    if (fromDate && toDate) {
      const from = dayjs(fromDate).startOf('day').format('YYYY-MM-DD HH:mm:ss');
      const to = dayjs(toDate).startOf('day').format('YYYY-MM-DD HH:mm:ss');

      queryBuilder = queryBuilder.andWhere(
        'reportIncident.createdAt >= :rFrom AND reportIncident.createdAt <= :rTo',
        { rFrom: from, rTo: to },
      );
    }

    const [data, total]: [ReportIncident[], number] = await queryBuilder
      .take(limit)
      .skip(skip)
      .orderBy(`reportIncident.${sortBy}`, orderBy)
      .getManyAndCount();

    return toList([data, total], page, limit);
  }

  async findOneReportIncident(
    id: number,
    lang: string,
  ): Promise<ReportIncident> {
    const reportIncident: ReportIncident =
      await this.reportIncidentRepository.findOne({
        where: { id },
      });

    if (!reportIncident) {
      const message: string = await this.i18n.t('reportIncident.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    return reportIncident;
  }

  async updateReportIncident(
    id: number,
    lang: string,
    { status }: UpdateReportIncidentDto,
  ): Promise<UpdateResult> {
    await this.findOneReportIncident(id, lang);

    const modified: { status: SolveStatus } = { status: status };

    return await this.reportIncidentRepository.update(id, modified);
  }

  async deleteReportIncident(id: number, lang: string): Promise<DeleteResult> {
    await this.findOneReportIncident(id, lang);

    return await this.reportIncidentRepository.update(id, {
      deletedAt: dayjs(),
    });
  }
}
