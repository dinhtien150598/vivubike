import { getRepository } from '@common/utils/legacy-repository';
import { BicycleService } from '@modules/bicycle/bicycle.service';
import Bicycle from '@modules/bicycle/entities/bicycle.entity';
import { HttpService } from '@nestjs/axios';
import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  getDistance,
  parseLatLngLocation,
  removeAccents,
} from '@common/utils/common';
import { List } from '@common/utils/list-response';
import { OrderBy } from '@common/utils/order-by';
import { pageParams, toList } from '@common/utils/pagination';
import * as dayjs from 'dayjs';
import * as isBetween from 'dayjs/plugin/isBetween';
import * as timezone from 'dayjs/plugin/timezone';
import * as utc from 'dayjs/plugin/utc';
import { Request } from 'express';
import { toLower, trim, uniqBy } from 'lodash';
import { I18nService } from 'nestjs-i18n';
import {
  DeleteResult,
  EntityManager,
  In,
  Repository,
  SelectQueryBuilder,
} from 'typeorm';
import { getLockCommand } from '@common/utils/lock-command';
import { Status } from '../bicycle/bicycle.constants';
import Organization from '../organization/entities/organization.entity';
import { RedisService } from '@shared/redis/redis.service';
import { SystemConfigService } from '../system-config/system-config.service';
import { CreateStationDto } from './dto/create-station.dto';
import { DetailStationDto } from './dto/detail-station.dto';
import { ListStationDto, SortByStation } from './dto/list-station.dto';
import {
  NearStationInOrganizationDto,
  SortByNearStationOrganization,
} from './dto/near-station-organization.dto';
import { NearStationDto, SortByNearStation } from './dto/near-station.dto';
import { StationNearUserDto } from './dto/station-near-user.dto';
import { UpdateStationDto } from './dto/update-station.dto';
import Station from './entities/station.entity';
import { DEFAULT_DISTANCE } from './station.constant';
dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(isBetween);

const tz = 'Asia/Ho_Chi_Minh';

@Injectable()
export class StationService implements OnModuleInit {
  private logger = new Logger(StationService.name);

  constructor(
    @InjectRepository(Station)
    private stationRepository: Repository<Station>,
    private readonly i18n: I18nService,
    private readonly bicycleService: BicycleService,
    private readonly httpService: HttpService,
    private readonly systemConfigService: SystemConfigService,
    private readonly redisService: RedisService,
  ) {}

  async onModuleInit() {
    try {
      const stations = await this.stationRepository.find({
        where: { isActive: true },
      });
      const stationData = stations.map((i) => ({
        id: i.id,
        lat: i.lat,
        long: i.long,
      }));
      const redisKey = `list_station_data`;
      await this.redisService.setValue(redisKey, JSON.stringify(stationData));

      console.log('🚀️ ~ sync redis station success');
    } catch (error) {
      console.log('🛑️ ~ Errors [sync station redis]', error);
    }
  }

  async create(
    {
      name,
      lat,
      long,
      address,
      park_limit,
      description,
      isActive,
      bicyleIds,
      openTime,
      closeTime,
      organizationId,
    }: CreateStationDto,
    lang: string,
  ): Promise<Station> {
    const trimName: string = trim(name);
    if (!trimName) {
      const message: string = await this.i18n.t('station.nameRequired', {
        lang,
      });

      throw new BadRequestException(message);
    }

    const nStation: Station = new Station();

    const trimAddress: string = trim(address);
    nStation.name = trimName;
    nStation.description = trim(description);
    nStation.lat = lat;
    nStation.long = long;
    nStation.address = trimAddress;
    nStation.park_limit = park_limit;
    nStation.isActive = isActive;
    nStation.openTime = trim(openTime);
    nStation.closeTime = trim(closeTime);
    nStation.searchAddress = removeAccents(trimAddress);

    const hourOpenTime = +openTime.split(':')[0];
    const hourCloseTime = +closeTime.split(':')[0];
    if (hourCloseTime < hourOpenTime) {
      const message: string = await this.i18n.t('station.closeMustAfterOpen', {
        lang,
      });

      throw new BadRequestException(message);
    }

    let listBicycle: Bicycle[] = [];
    if (bicyleIds?.length) {
      const setBicycleIds: number[] = [...new Set(bicyleIds)];
      const bicycles = await Promise.all(
        setBicycleIds.map(
          async (bicycleId: number) =>
            await this.bicycleService.findByCondition({ id: bicycleId }),
        ),
      );

      const bicycleRental = bicycles.filter(
        (b) => b.status === Status.RENTAL || b.status === Status.TEMPORARY,
      );
      if (bicycleRental.length) {
        const message: string = await this.i18n.t(
          'station.create.bicycleRental',
          {
            lang,
          },
        );

        throw new BadRequestException(message);
      }

      // Validate if paking < list BicycleId
      if (setBicycleIds.length > park_limit) {
        const message: string = await this.i18n.t(
          'station.notGreaterThanParking',
          {
            lang,
          },
        );

        throw new BadRequestException(message);
      }

      listBicycle = bicycles.filter((bicycle: Bicycle) => !!bicycle);
    }

    nStation.bicycles = listBicycle;
    nStation.parking = listBicycle.length ?? 0;

    if (organizationId || typeof organizationId !== 'undefined') {
      const existOrganization = await getRepository(Organization).findOne({
        where: { id: organizationId },
      });
      if (!existOrganization) {
        const message: string = await this.i18n.t('organization.notFound', {
          lang,
        });

        throw new BadRequestException(message);
      }

      nStation.organization = existOrganization;
    }

    const station = await this.stationRepository.save(nStation);
    // sync station redis data
    const redisKey = 'list_station_data';
    const stationRedis = await this.redisService.getValue(redisKey);
    if (stationRedis) {
      const stationData = JSON.parse(stationRedis) as {
        id: number;
        lat: number;
        long: number;
      }[];
      const uniqStation = uniqBy(
        [
          ...stationData,
          { id: station.id, lat: station.lat, long: station.long },
        ],
        'id',
      );

      await this.redisService.setValue(redisKey, JSON.stringify(uniqStation));
    }

    return station;
  }

  async checkRentalTime(station: Station): Promise<boolean> {
    const timeNow = dayjs().add(7, 'hour').toDate();
    const [hourOpenTime, minuteOpenTime]: string[] =
      station.openTime.split(':');
    const [hourCloseTime, minuteCloseTime]: string[] =
      station.closeTime.split(':');
    // update: để set về timezone vn (time utc + 7 => set start day -> set time station)
    const openTime = dayjs()
      .add(7, 'hour')
      .startOf('day')
      .set('hour', Number(hourOpenTime))
      .set('minute', Number(minuteOpenTime))
      .toDate();
    const closeTime = dayjs()
      .add(7, 'hour')
      .startOf('day')
      .set('hour', Number(hourCloseTime))
      .set('minute', Number(minuteCloseTime))
      .toDate();

    const inRentalTime: boolean = dayjs(timeNow).isBetween(
      openTime,
      closeTime,
      'second',
      '()',
    );
    this.logger.debug('🚀️ ~ [checkRentalTime]:::', {
      stationId: station.id,
      openTime,
      closeTime,
      timeNow,
      inRentalTime,
    });
    return inRentalTime;
  }

  clauseDistance(lat: number, long: number, params: unknown[]): string {
    // lat/long become $n bind params — the old interpolation allowed
    // injection into this raw query.
    params.push(lat, lat, long);
    const n = params.length;
    return `SELECT  *,( 3959 * acos( cos( radians($${n - 2}) ) * cos( radians( lat ) ) * cos( radians( long ) - radians($${n}) ) + sin( radians($${n - 1}) ) * sin( radians( lat ) ) ) )  AS distance FROM station`;
  }

  // find nearest point with distance <= 300m
  async nearest(lat: number, long: number, distance = 0.3) {
    const params: unknown[] = [];
    const raw = await this.stationRepository.query(
      `
    SELECT nStation.* FROM (${this.clauseDistance(lat, long, params)}) nStation
    WHERE distance < $${params.length + 1} AND nStation."deletedAt" IS NULL
    ORDER BY distance ASC
  `,
      [...params, distance],
    );

    return raw;
  }

  async findOneWithDistanceNotRelation(
    id: number,
    lat: number,
    long: number,
  ): Promise<Station> {
    const params: unknown[] = [];
    const raw: Station[] = await this.stationRepository.query(
      `
      SELECT * FROM (${this.clauseDistance(lat, long, params)}) nStation
      WHERE id = $${params.length + 1}
    `,
      [...params, id],
    );

    return raw?.[0];
  }

  async rawQueryDistance(payload: {
    lat: number;
    long: number;
    distance?: number;
    sortBy?: any;
    orderBy: OrderBy;
    skip: number;
    limit: number;
  }): Promise<any[]> {
    const {
      lat,
      long,
      distance = 10,
      // sortBy,
      orderBy = OrderBy.ASC,
      skip = 0,
      limit = 10,
    } = payload;

    const nDistance = distance ? distance : DEFAULT_DISTANCE;
    const params: unknown[] = [];
    const raw: Station[] = await this.stationRepository.query(
      `
      SELECT * FROM (${this.clauseDistance(lat, long, params)}) AS nStation
      WHERE nStation."distance" < $${params.length + 1} AND nStation."deletedAt" IS NULL
      ORDER BY distance $${params.length + 2} OFFSET $${params.length + 3} LIMIT $${params.length + 4};
    `,
      [...params, nDistance, orderBy, skip, limit],
    );

    return raw;
  }

  async find(query: ListStationDto): Promise<List<Station>> {
    const {
      sortBy = SortByStation.ID,
      orderBy = OrderBy.DESC,
      name,
      organizationId,
    } = query;

    const { page, limit, skip } = pageParams(query);

    let queryBuilder: SelectQueryBuilder<Station> = this.stationRepository
      .createQueryBuilder('station')
      .leftJoinAndSelect('station.bicycles', 'bicycles')
      .leftJoinAndSelect('station.organization', 'organization');

    const trimName = trim(name);
    if (trimName) {
      queryBuilder = queryBuilder.andWhere(`LOWER(station.name) LIKE :sName`, {
        sName: `%${toLower(trimName)}%`,
      });
    }

    if (organizationId) {
      queryBuilder = queryBuilder.andWhere('organization.id = :oId', {
        oId: +organizationId,
      });
    }

    const [data, total]: [Station[], number] = await queryBuilder
      .andWhere('station.isActive = TRUE')
      .take(limit)
      .skip(skip)
      .orderBy(`station.${sortBy}`, orderBy)
      .getManyAndCount();

    const result = data.map((station) => {
      const parkingBicycle = station.bicycles
        .filter(
          (b) => b?.status === Status.LOCKED || b?.status === Status.UNLOCKED,
        )
        .sort((a, b) => b?.id - a?.id);

      return {
        ...station,
        parking: parkingBicycle.length,
        bicycles: parkingBicycle,
      };
    });

    return toList([result, total], page, limit);
  }

  async adminFindAll(query: ListStationDto): Promise<List<Station>> {
    const {
      sortBy = SortByStation.ID,
      orderBy = OrderBy.DESC,
      name,
      organizationId,
      isActive,
    } = query;

    const { page, limit, skip } = pageParams(query);

    let queryBuilder: SelectQueryBuilder<Station> = this.stationRepository
      .createQueryBuilder('station')
      .leftJoinAndSelect('station.bicycles', 'bicycles')
      .leftJoinAndSelect('bicycles.locks', 'locks')
      .leftJoinAndSelect('station.organization', 'organization');

    const trimName = trim(name);
    if (trimName) {
      queryBuilder = queryBuilder.andWhere(`LOWER(station.name) LIKE :sName`, {
        sName: `%${toLower(trimName)}%`,
      });
    }

    if (organizationId) {
      queryBuilder = queryBuilder.andWhere('organization.id = :oId', {
        oId: +organizationId,
      });
    }

    if (typeof isActive !== 'undefined') {
      queryBuilder = queryBuilder.andWhere('station.isActive = :isActive', {
        isActive,
      });
    }

    const [data, total]: [Station[], number] = await queryBuilder
      .take(limit)
      .skip(skip)
      .orderBy(`station.${sortBy}`, orderBy)
      .getManyAndCount();

    const result = data.map((station) => {
      const parkingBicycle = station.bicycles.sort((a, b) => b?.id - a?.id);

      return {
        ...station,
        bicycles: parkingBicycle,
      };
    });

    return toList([result, total], page, limit);
  }

  async findNear(query: NearStationDto): Promise<List<Station>> {
    const {
      lat,
      long,
      orderBy = OrderBy.ASC,
      sortBy = SortByNearStation.DISTANCE,
      distance,
    } = query;

    const { page, limit, skip } = pageParams(query);

    const raw = await this.rawQueryDistance({
      lat,
      long,
      distance: Number(distance),
      skip,
      limit,
      orderBy,
      sortBy,
    });
    const stationId = raw.map((s) => s.id);
    const stations: Station[] = await this.stationRepository.find({
      where: {
        id: In(stationId),
        isActive: true,
      },
      relations: ['bicycles', 'organization'],
    });
    const total = stations.length;

    const data = raw
      .map((r) => {
        const station = stations.filter((s) => s.id === r.id)[0] as Station;
        const distance = r?.distance;
        if (typeof distance !== 'number' || !station) return;

        const parkingBicycle = station.bicycles
          .filter(
            (b) => b?.status === Status.LOCKED || b?.status === Status.UNLOCKED,
          )
          .sort((a, b) => b?.id - a?.id);

        return {
          ...station,
          parking: parkingBicycle.length,
          bicycles: parkingBicycle,
          distance,
        };
      })
      .filter((v) => v);

    return toList([data, total], page, limit);
  }

  async findNearInOrganization(
    query: NearStationInOrganizationDto,
    lang: string,
  ): Promise<List<Station>> {
    const { organizationId, lat, long } = query;

    const { page, limit, skip } = pageParams(query);

    const existOrganization = await getRepository(Organization).findOne({
      where: { id: +organizationId },
    });

    if (!existOrganization) {
      const message: string = await this.i18n.t('organization.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    const [stations, total] = await this.stationRepository.findAndCount({
      where: {
        organizationId: organizationId,
        isActive: true,
      },
      take: limit,
      skip: skip,
    });

    const data = stations
      .map((s) => {
        const distance =
          lat && long
            ? getDistance(
                { lat: lat, long: long },
                { lat: existOrganization.lat, long: existOrganization.long },
              )
            : getDistance(
                { lat: s.lat, long: s.long },
                { lat: existOrganization.lat, long: existOrganization.long },
              );

        const parkingBicycle = s.bicycles
          .filter(
            (b) => b?.status === Status.LOCKED || b?.status === Status.UNLOCKED,
          )
          .sort((a, b) => b?.id - a?.id);

        return {
          ...s,
          parking: parkingBicycle.length,
          bicycles: parkingBicycle,
          distance,
        };
      })
      .sort((a, b) => b?.distance - a?.distance);

    return toList([data, total], page, limit);
  }

  async findOneWithDistance(
    id: number,
    query: DetailStationDto,
    lang: string,
  ): Promise<Station> {
    const { lat, long } = query;
    const station = await this.stationRepository
      .createQueryBuilder('station')
      .leftJoinAndSelect('station.bicycles', 'bicycles')
      .leftJoinAndSelect('station.organization', 'organization')
      .leftJoinAndSelect('bicycles.locks', 'locks')
      .where('station.id = :sId', { sId: id })
      .getOne();

    if (!station) {
      const message: string = await this.i18n.t('station.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    if (!station.isActive) {
      const message: string = await this.i18n.t('station.inactive', {
        lang,
      });

      throw new BadRequestException(message);
    }

    if (lat && long) {
      const distance = getDistance(
        { lat: lat, long: long },
        { lat: station.lat, long: station.long },
      );

      const parkingBicycle = station.bicycles
        .filter(
          (b) => b?.status === Status.LOCKED || b?.status === Status.UNLOCKED,
        )
        .sort((a, b) => b?.id - a?.id);

      const stationData = {
        ...station,
        parking: parkingBicycle.length,
        bicycles: parkingBicycle,
        distance,
      };

      return stationData;
    }

    return station;
  }

  async findOne(id: number, lang: string): Promise<Station> {
    const station: Station = await this.stationRepository.findOne({
      where: { id },
      relations: ['bicycles', 'organization', 'bicycles.locks'],
    });

    if (!station) {
      const message: string = await this.i18n.t('station.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    return station;
  }

  async findByCondition(condition: Partial<Station>): Promise<Station> {
    return await this.stationRepository.findOne({ where: condition });
  }

  async update(
    id: number,
    {
      name,
      description,
      lat,
      long,
      address,
      park_limit,
      isActive,
      bicyleIds,
      openTime,
      closeTime,
      organizationId,
    }: UpdateStationDto,
    lang: string,
  ): Promise<Station> {
    const station: Station = await this.findOne(id, lang);
    const oldLat = station.lat;
    const oldLong = station.long;
    if (name) {
      const trimName: string = trim(name);
      station.name = trimName || station.name;
    }

    station.description = trim(description) || station.description;
    const parkLimit = park_limit || station.park_limit;
    station.park_limit = parkLimit;
    station.lat = lat || station.lat;
    station.long = long || station.long;
    station.address = trim(address) || station.address;

    if (typeof isActive === 'boolean') {
      station.isActive = isActive;
    }

    const trimOpenTime = trim(openTime) || station.openTime;
    const trimCloseTime = trim(closeTime) || station.closeTime;
    const hourOpenTime = +trimOpenTime.split(':')[0];
    const hourCloseTime = +trimCloseTime.split(':')[0];
    if (hourCloseTime < hourOpenTime) {
      const message: string = await this.i18n.t('station.closeMustAfterOpen', {
        lang,
      });

      throw new BadRequestException(message);
    }

    station.openTime = trimOpenTime;
    station.closeTime = trimCloseTime;
    station.searchAddress =
      removeAccents(trim(address)) || station.searchAddress;

    let listBicycle: Bicycle[] = [];
    if (bicyleIds?.length) {
      const bicycleStationIds = station.bicycles.map((i) => i?.id);
      const setBicycleIds: number[] = [...new Set(bicyleIds)];
      const bicycles = await Promise.all(
        setBicycleIds.map((bicycleId: number) =>
          this.bicycleService.findByCondition({ id: bicycleId }),
        ),
      );
      const listCheck: Bicycle[] = [];
      for (const bicycle of bicycles) {
        const gBicycle = bicycleStationIds.some((bId) => bId === bicycle.id);
        if (!gBicycle) {
          listCheck.push(bicycle);
        }
      }
      if (listCheck.length) {
        const existRentalBicycle = listCheck.some(
          (b) => b.status === Status.RENTAL || b.status === Status.TEMPORARY,
        );
        if (existRentalBicycle) {
          const message: string = await this.i18n.t(
            'station.create.bicycleRental',
            {
              lang,
            },
          );
          throw new BadRequestException(message);
        }
      }
      listBicycle = bicycles;
    }

    station.bicycles = listBicycle;
    station.parking = listBicycle.length ?? 0;

    if (organizationId || typeof organizationId !== 'undefined') {
      const existOrganization = await getRepository(Organization).findOne({
        where: { id: organizationId },
      });
      if (!existOrganization) {
        const message: string = await this.i18n.t('organization.notFound', {
          lang,
        });

        throw new BadRequestException(message);
      }

      station.organization = existOrganization;
    }
    if (oldLat !== lat || oldLong !== long) {
      // sync station redis data
      const redisKey = 'list_station_data';
      const stationRedis = await this.redisService.getValue(redisKey);
      if (stationRedis) {
        const stationData = JSON.parse(stationRedis) as {
          id: number;
          lat: number;
          long: number;
        }[];
        const gStation = stationData.filter((i) => i.id === station.id)[0];
        if (gStation) {
          gStation.lat = station.lat;
          gStation.long = station.long;
          await this.redisService.setValue(
            redisKey,
            JSON.stringify(stationData),
          );
        }
      }
    }

    return await this.stationRepository.save(station);
  }

  async remove(id: number, lang: string): Promise<DeleteResult> {
    await this.findOne(id, lang);

    return await this.stationRepository.update(id, {
      deletedAt: dayjs().toDate(),
    });
  }

  async updateParking(
    bicycle: Bicycle,
    startStation: Station,
    endStation: Station,
    transactionManager: EntityManager,
  ) {
    try {
      if (startStation.id !== endStation.id) {
        const [gStartStation, gEndStation] = await Promise.all([
          getRepository(Station).findOne({
            where: { id: startStation.id },
            relations: ['bicycles'],
          }),
          getRepository(Station).findOne({
            where: { id: endStation.id },
            relations: ['bicycles'],
          }),
        ]);

        const bicycleStationStart = gStartStation.bicycles;
        const bicycleStationEnd = gEndStation.bicycles;

        const nBicycleStart = bicycleStationStart.filter(
          (b) => b.id !== bicycle.id,
        );
        const nBicycleEnd = uniqBy([...bicycleStationEnd, bicycle], 'id');

        const parkingStart = nBicycleStart.length || 0;
        const parkingEnd = nBicycleEnd.length || 0;

        // station start
        gStartStation.bicycles = nBicycleStart;
        gStartStation.parking = parkingStart;
        // station end
        gEndStation.bicycles = nBicycleEnd;
        gEndStation.parking = parkingEnd;

        await transactionManager.getRepository(Station).save(gEndStation);
        await transactionManager.getRepository(Station).save(gStartStation);
      } else {
        const gStation = await getRepository(Station).findOne({
          where: { id: startStation.id },
          relations: ['bicycles'],
        });

        const nBicycles = uniqBy([...gStation.bicycles, bicycle], 'id');
        const parking = nBicycles.length || 0;

        await transactionManager
          .getRepository(Station)
          .update({ id: gStation.id }, { parking });
        await transactionManager.getRepository(Bicycle).update(
          {
            id: bicycle.id,
          },
          { stationId: gStation.id },
        );
      }
    } catch (error) {
      console.log('🛑️ ~ Errors updateParking', error);
    }
  }

  /**
   * @TODO :tính trạm gần với toạ độ user gửi lên
   */
  // GET ::: /station/near-by-me
  async stationNearByMe(query: StationNearUserDto, lang: string) {
    const { bicycleId, lat, long } = query;

    const bicycle = await getRepository(Bicycle).findOne({
      where: { id: bicycleId },
      relations: ['locks'],
    });
    if (!bicycle || !bicycle.locks?.length) {
      const message: string = await this.i18n.t('bicycle.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    const lock = bicycle.locks[0];
    const userLocation = parseLatLngLocation(lat, long);
    const bicycleLocation = parseLatLngLocation(lock.lat, lock.long);

    const stations = await this.stationRepository
      .createQueryBuilder('station')
      .where('station.isActive = TRUE')
      .getMany();

    const sortStationDistance = stations
      .map((station) => {
        const distance = getDistance(
          { lat: lat, long: long },
          { lat: station.lat, long: station.long },
        );

        return {
          ...station,
          distance,
        };
      })
      .sort((a, b) => a.distance - b.distance);
    const stationNearestUser = sortStationDistance[0];
    const stationLocation = parseLatLngLocation(
      stationNearestUser.lat,
      stationNearestUser.long,
    );

    // // tính khoảng cách vị trí
    const distanceBetweenUserAndBicycle = getDistance(
      { lat: userLocation.lat, long: userLocation.long },
      { lat: bicycleLocation.lat, long: bicycleLocation.long },
    );
    const distanceBetweenUserAndStation = getDistance(
      { lat: userLocation.lat, long: userLocation.long },
      { lat: stationLocation.lat, long: stationLocation.long },
    );
    const distanceBetweenLockAndStation = getDistance(
      { lat: bicycleLocation.lat, long: bicycleLocation.long },
      { lat: stationLocation.lat, long: stationLocation.long },
    );

    return {
      stationNearUser: stationNearestUser,
      distanceBetweenUserAndBicycle,
      distanceBetweenUserAndStation,
      distanceBetweenLockAndStation,
      bicycle,
      user: {
        lat,
        long,
      },
    };
  }
}
