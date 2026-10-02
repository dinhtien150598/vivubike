import Admin from '@modules/admin/entities/admin.entity';
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { List } from '@common/utils/list-response';
import { OrderBy } from '@common/utils/order-by';
import { pageParams, toList } from '@common/utils/pagination';
import { lowerCase, trim } from 'lodash';
import { I18nService } from 'nestjs-i18n';
import { DeleteResult, FindOperator, Raw, Repository } from 'typeorm';
import { CreateNewsDto } from './dto/create-news.dto';
import { ListNewsDto, SortByNews } from './dto/list-news.dto';
import { UpdateNewsDto } from './dto/update-news.dto';
import News from './entities/news.entity';
import { NewsStatus } from './news.constant';

@Injectable()
export class NewsService {
  constructor(
    @InjectRepository(News)
    private newsRepository: Repository<News>,
    private readonly i18n: I18nService,
  ) {}

  async create(
    { title, content, description, status }: CreateNewsDto,
    admin: Admin,
  ): Promise<News> {
    const news: News = new News();

    news.title = trim(title);
    news.description = trim(description);
    news.content = trim(content);
    news.status = status;

    news.author = admin;

    return await this.newsRepository.save(news);
  }

  async find(query: ListNewsDto): Promise<List<News>> {
    const {
      sortBy = SortByNews.ID,
      orderBy = OrderBy.ASC,
      title,
      status,
    } = query;

    const { page, limit, skip } = pageParams(query);

    const filters: {
      title?: FindOperator<string>;
      status?: NewsStatus;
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

    const [data, total]: [News[], number] =
      await this.newsRepository.findAndCount({
        where: filters,
        order: { [sortBy]: orderBy },
        take: limit,
        skip,
      });

    return toList([data, total], page, limit);
  }

  async findOne(id: number, lang: string): Promise<News> {
    const news: News = await this.newsRepository.findOne({
      where: { id },
      relations: ['author'],
    });

    if (!news) {
      const message: string = await this.i18n.t('news.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    return news;
  }

  async update(
    id: number,
    { title, content, description, status }: UpdateNewsDto,
    lang: string,
  ): Promise<News> {
    const news: News = await this.findOne(id, lang);

    news.title = trim(title);
    news.description = trim(description);
    news.content = trim(content);
    news.status = status;

    return await this.newsRepository.save(news);
  }

  async remove(id: number, lang: string): Promise<DeleteResult> {
    await this.findOne(id, lang);

    return await this.newsRepository.delete(id);
  }
}
