import { getRepository } from '@common/utils/legacy-repository';
import Rating from '@modules/rating/entities/rating.entity';
import Rent from '@modules/rent/entities/rent.entity';
import { RentService } from '@modules/rent/rent.service';
import User from '@modules/user/entities/user.entity';
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { List } from '@common/utils/list-response';
import { OrderBy } from '@common/utils/order-by';
import { pageParams, toList } from '@common/utils/pagination';
import * as dayjs from 'dayjs';
import { trim } from 'lodash';
import { I18nService } from 'nestjs-i18n';
import { DeleteResult, Repository, SelectQueryBuilder } from 'typeorm';
import { CreateRatingDto } from './dto/create-rating.dto';
import { ListRatingDto, SortByRating } from './dto/list-rating.dto';
import {
  ListRatingByUserDto,
  SortRatingByUser,
} from './dto/list-rating-by-user.dto';

@Injectable()
export class RatingService {
  constructor(
    @InjectRepository(Rating)
    private ratingRepository: Repository<Rating>,
    private readonly i18n: I18nService,
    private readonly rentService: RentService,
  ) {}

  async create(
    { rating, message, rentId }: CreateRatingDto,
    user: User,
    lang: string,
  ): Promise<Rating> {
    const rent = await getRepository(Rent)
      .createQueryBuilder('rent')
      .leftJoinAndSelect('rent.bill', 'bill')
      .leftJoinAndSelect('bill.user', 'user')
      .where('rent.id = :rId', { rId: rentId })
      .andWhere('user.id = :uId', { uId: user.id })
      .getOne();
    if (!rent) {
      const message: string = await this.i18n.t('rent.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    // check exist rating user
    const gRating = await this.ratingRepository.findOne({
      where: { userId: user.id, rentId: rentId },
      relations: ['user', 'rent'],
    });
    if (gRating) {
      const message: string = await this.i18n.t('rating.create.exist', {
        lang,
      });

      throw new BadRequestException(message);
    }

    const nRating: Rating = new Rating();
    nRating.rating = rating;
    nRating.message = trim(message) || null;
    nRating.userId = user.id;
    nRating.rentId = rent.id;

    return await this.ratingRepository.save(nRating);
  }

  async find(listRatingDto: ListRatingDto): Promise<List<Rating>> {
    const {
      rating,
      sortBy = SortByRating.RATING,
      orderBy = OrderBy.DESC,
    } = listRatingDto;

    const { page, limit, skip } = pageParams(listRatingDto);

    let queryBuilder = await this.ratingRepository
      .createQueryBuilder('rating')
      .leftJoinAndSelect('rating.user', 'userReport')
      .leftJoinAndSelect('rating.rent', 'rent')
      .leftJoinAndSelect('rent.bicycle', 'bicycle')
      .leftJoinAndSelect('rent.user', 'user');

    if (rating) {
      queryBuilder = queryBuilder.where('rating.rating = :rRating', {
        rRating: rating,
      });
    }

    const [data, total]: [Rating[], number] = await queryBuilder
      .take(limit)
      .skip(skip)
      .orderBy(`rating.${sortBy}`, orderBy)
      .getManyAndCount();

    return toList([data, total], page, limit);
  }

  async findByUser(
    id: number,
    payload: ListRatingByUserDto,
  ): Promise<List<Rating>> {
    const {
      sortBy = SortRatingByUser.ID,
      orderBy = OrderBy.DESC,
      fromDate,
      toDate,
      rating,
    } = payload;

    const { page, limit, skip } = pageParams(payload);

    let queryBuilder: SelectQueryBuilder<Rating> = this.ratingRepository
      .createQueryBuilder('rating')
      .leftJoinAndSelect('rating.user', 'user')
      .leftJoinAndSelect('rating.rent', 'rent')
      .leftJoinAndSelect('rent.ticket', 'ticketUser')
      .leftJoinAndSelect('ticketUser.ticket', 'ticket')
      .leftJoinAndSelect('rent.stationStart', 'stationStart')
      .leftJoinAndSelect('rent.stationEnd', 'stationEnd')
      .leftJoinAndSelect('rent.bicycle', 'bicycle')
      .leftJoinAndSelect('rent.bill', 'bill')
      .where('user.id = :uId', { uId: id });

    if (rating) {
      queryBuilder = queryBuilder.andWhere('rating.rating = :rRating', {
        rRating: Number(rating),
      });
    }

    if (fromDate && toDate) {
      const from = dayjs(fromDate).startOf('day').format('YYYY-MM-DD HH:mm:ss');
      const to = dayjs(toDate).startOf('day').format('YYYY-MM-DD HH:mm:ss');

      queryBuilder = queryBuilder.andWhere(
        'rating.createdAt >= :rFrom AND rating.createdAt <= :rTo',
        { rFrom: from, rTo: to },
      );
    }

    const [data, total]: [Rating[], number] = await queryBuilder
      .select([
        'rating',
        'rent',
        'ticketUser',
        'ticket',
        'stationStart',
        'stationEnd',
        'bicycle',
        'bill',
      ])
      .take(limit)
      .skip(skip)
      .orderBy(`rating.${sortBy}`, orderBy)
      .getManyAndCount();

    return toList([data, total], page, limit);
  }

  async findOne(id: number, lang: string): Promise<Rating> {
    const rating: Rating = await this.ratingRepository
      .createQueryBuilder('rating')
      .leftJoinAndSelect('rating.user', 'user')
      .leftJoinAndSelect('rating.rent', 'rent')
      .leftJoinAndSelect('rent.stationStart', 'stationStart')
      .leftJoinAndSelect('rent.stationEnd', 'stationEnd')
      .leftJoinAndSelect('rent.tracking', 'tracking')
      .leftJoinAndSelect('rent.organization', 'organization')
      .leftJoinAndSelect('rent.ticket', 'ticketUser')
      .leftJoinAndSelect('ticketUser.ticket', 'ticket')
      .where('rating.id = :rId', { rId: id })
      .getOne();
    if (!rating) {
      const message: string = await this.i18n.t('rating.notFound', { lang });

      throw new BadRequestException(message);
    }

    return rating;
  }

  async remove(id: number, lang: string): Promise<boolean> {
    await this.findOne(id, lang);
    try {
      const resp = await this.ratingRepository.update(
        { id },
        { deletedAt: dayjs().toDate() },
      );
      if (!resp.affected) return false;

      return true;
    } catch (error) {
      console.log('🛑️ ~ Errors removeRating', error);

      return false;
    }
  }
}
