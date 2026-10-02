import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { List } from '@common/utils/list-response';
import { OrderBy } from '@common/utils/order-by';
import { pageParams, toList } from '@common/utils/pagination';
import { lowerCase, trim } from 'lodash';
import { I18nService } from 'nestjs-i18n';
import { DeleteResult, FindOperator, Raw, Repository } from 'typeorm';
import { CreateFaqDto } from './dto/create-faq.dto';
import { ListFaqDto, SortByFaq } from './dto/list-faq.dto';
import { UpdateFaqDto } from './dto/update-faq.dto';
import FAQ from './entities/faq.entity';

@Injectable()
export class FaqService {
  constructor(
    @InjectRepository(FAQ)
    private faqRepository: Repository<FAQ>,
    private readonly i18n: I18nService,
  ) {}

  async create({ title, content }: CreateFaqDto): Promise<FAQ> {
    const faq: FAQ = new FAQ();

    faq.title = trim(title);
    faq.content = trim(content);

    return await this.faqRepository.save(faq);
  }

  async find(query: ListFaqDto): Promise<List<FAQ>> {
    const { sortBy = SortByFaq.ID, orderBy = OrderBy.ASC, title } = query;

    const { page, limit, skip } = pageParams(query);

    const filters: {
      title?: FindOperator<string>;
    } = {};

    const nTitle: string = trim(title);

    if (nTitle) {
      filters.title = Raw((alias: string) => `LOWER(${alias}) Like :value`, {
        value: `%${lowerCase(nTitle)}%`,
      });
    }

    const [data, total]: [FAQ[], number] =
      await this.faqRepository.findAndCount({
        where: filters,
        order: { [sortBy]: orderBy },
        take: limit,
        skip,
      });

    return toList([data, total], page, limit);
  }

  async findOne(id: number, lang: string): Promise<FAQ> {
    const faq: FAQ = await this.faqRepository.findOne({
      where: { id },
    });

    if (!faq) {
      const message: string = await this.i18n.t('faq.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    return faq;
  }

  async update(
    id: number,
    { title, content }: UpdateFaqDto,
    lang: string,
  ): Promise<FAQ> {
    const faq: FAQ = await this.findOne(id, lang);

    faq.title = trim(title);
    faq.content = trim(content);

    return await this.faqRepository.save(faq);
  }

  async remove(id: number, lang: string): Promise<DeleteResult> {
    await this.findOne(id, lang);

    return await this.faqRepository.delete(id);
  }
}
