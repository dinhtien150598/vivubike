import { getRepository } from '@common/utils/legacy-repository';
import File from '@modules/file/entities/file.entity';
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { List } from '@common/utils/list-response';
import { OrderBy } from '@common/utils/order-by';
import { pageParams, toList } from '@common/utils/pagination';
import * as dayjs from 'dayjs';
import { lowerCase, trim } from 'lodash';
import { I18nService } from 'nestjs-i18n';
import { DeleteResult, FindOperator, Raw, Repository } from 'typeorm';
import { CreateGuideDto } from './dto/create-guide.dto';
import { ListGuideDto, SortByGuide } from './dto/list-guide.dto';
import { UpdateGuideDto } from './dto/update-guide.dto';
import Guide from './entities/guide.entity';
import { GuideStatus } from './guide.constant';

@Injectable()
export class GuideService {
  constructor(
    @InjectRepository(Guide)
    private guideRepository: Repository<Guide>,
    private readonly i18n: I18nService,
  ) {}

  async create(
    { title, content, status, thumbnailId }: CreateGuideDto,
    lang: string,
  ): Promise<Guide> {
    const nGuide: Guide = new Guide();

    nGuide.title = trim(title);
    nGuide.content = trim(content);
    nGuide.status = status;

    const thumbnail: File = await getRepository(File).findOne({
      where: { id: thumbnailId },
    });

    if (!thumbnail) {
      const message: string = await this.i18n.t('file.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    nGuide.thumbnail = thumbnail;

    return await this.guideRepository.save(nGuide);
  }

  async find(query: ListGuideDto): Promise<List<Guide>> {
    const {
      sortBy = SortByGuide.ID,
      orderBy = OrderBy.ASC,
      title,
      status,
    } = query;

    const { page, limit, skip } = pageParams(query);

    const filters: {
      title?: FindOperator<string>;
      status?: GuideStatus;
    } = {};

    const nTitle: string = trim(title);

    if (nTitle) {
      filters.title = Raw((alias: string) => `LOWER(${alias}) Like :value`, {
        value: `%${lowerCase(nTitle)}%`,
      });
    }

    if (status) {
      filters.status = status;
    }

    const [data, total]: [Guide[], number] =
      await this.guideRepository.findAndCount({
        where: filters,
        order: { [sortBy]: orderBy },
        take: limit,
        skip,
        relations: ['thumbnail'],
      });

    return toList([data, total], page, limit);
  }

  async findOne(id: number, lang: string): Promise<Guide> {
    const guide: Guide = await this.guideRepository.findOne({
      where: { id },
      relations: ['thumbnail'],
    });

    if (!guide) {
      const message: string = await this.i18n.t('guide.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    return guide;
  }

  async update(
    id: number,
    { title, content, status, thumbnailId }: UpdateGuideDto,
    lang: string,
  ): Promise<Guide> {
    const guide: Guide = await this.findOne(id, lang);

    guide.title = trim(title);
    guide.content = trim(content);
    guide.status = status;

    if (thumbnailId !== guide.thumbnail.id) {
      const thumbnail: File = await getRepository(File).findOne({
        where: { id: thumbnailId },
      });

      if (!thumbnail) {
        const message: string = await this.i18n.t('file.notFound', {
          lang,
        });

        throw new BadRequestException(message);
      }

      guide.thumbnail = thumbnail;
    }

    return await this.guideRepository.save(guide);
  }

  async remove(id: number, lang: string): Promise<DeleteResult> {
    await this.findOne(id, lang);

    return await this.guideRepository.update(id, { deletedAt: dayjs() });
  }
}
