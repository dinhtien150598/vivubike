import { getRepository } from '@common/utils/legacy-repository';
import Lock from '@modules/lock/entities/lock.entity';
import Station from '@modules/station/entities/station.entity';
import { StationService } from '@modules/station/station.service';
import { RentService } from '@modules/rent/rent.service';
import { BadRequestException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { List } from '@common/utils/list-response';
import { OrderBy } from '@common/utils/order-by';
import { pageParams, toList } from '@common/utils/pagination';
import * as dayjs from 'dayjs';
import { toLower, trim } from 'lodash';
import { I18nService } from 'nestjs-i18n';
import {
  Brackets,
  EntityManager,
  Not,
  Repository,
  SelectQueryBuilder,
} from 'typeorm';
import { bicycleStatusReadyRent, Status } from './bicycle.constants';
import { CreateBicycleDto } from './dto/create-bicycle.dto';
import { DetailBicycleDto } from './dto/detail-bicycle.dto';
import { FindByNameDto } from './dto/find-by-name.dto';
import { ListBicycleDto, SortByBicycle } from './dto/list-bicycle.dto';
import { UpdateBicycleDto } from './dto/update-bicycle.dto';
import Bicycle from './entities/bicycle.entity';

/**
 * Fleet CRUD only. The trip lifecycle (unlock/temporaryUnlock/scan,
 * end/cancel, telemetry) lives in RentModule's TripService; log history
 * is delegated to RentService.getLogHistoryForBicycle.
 */
@Injectable()
export class BicycleService {
  constructor(
    @InjectRepository(Bicycle)
    private bicycleRepository: Repository<Bicycle>,
    private readonly i18n: I18nService,
    private readonly stationService: StationService,
    private readonly rentService: RentService,
  ) {}

  async create(
    {
      name,
      description,
      licensePlate,
      stationId,
      isActive,
      lockId,
      color,
      dateOfMaintain,
      dateOfUse,
      productionDate,
      state,
      vendor,
    }: CreateBicycleDto,
    lang: string,
  ): Promise<Bicycle> {
    const trimName: string = trim(name);
    if (!trimName) {
      const message: string = await this.i18n.t('bicycle.nameRequired', {
        lang,
      });
      throw new BadRequestException(message);
    }

    const trimPlate: string = trim(licensePlate);
    const lowerPlate = toLower(trimPlate);
    const findByLicense: Bicycle = await this.bicycleRepository
      .createQueryBuilder('bicycle')
      .where('LOWER(bicycle.licensePlate) = :bPlate', {
        bPlate: lowerPlate,
      })
      .getOne();
    if (findByLicense) {
      const message: string = await this.i18n.t('bicycle.exist.licensePlate', {
        lang,
      });
      throw new BadRequestException(message);
    }

    const nBicycle: Bicycle = new Bicycle();
    nBicycle.name = trimName;
    nBicycle.description = trim(description);
    nBicycle.licensePlate = trimPlate;
    nBicycle.isActive = isActive;
    const trimVendor = trim(vendor);
    if (trimVendor) {
      nBicycle.vendor = trimVendor;
    }
    const trimColor = trim(color);
    if (trimColor) {
      nBicycle.color = trimColor;
    }
    if (productionDate) {
      const validDate = dayjs(productionDate).isValid();
      nBicycle.productionDate = validDate
        ? dayjs(productionDate).toDate()
        : null;
    }
    if (dateOfUse) {
      const validDate = dayjs(dateOfUse).isValid();
      nBicycle.dateOfUse = validDate ? dayjs(dateOfUse).toDate() : null;
    }
    if (dateOfMaintain) {
      const validDate = dayjs(dateOfMaintain).isValid();
      nBicycle.dateOfMaintain = validDate
        ? dayjs(dateOfMaintain).toDate()
        : null;
    }
    if (state) {
      nBicycle.state = state;
    }
    if (stationId) {
      const station: Station = await this.stationService.findByCondition({
        id: stationId,
      });
      if (!station) {
        const message: string = await this.i18n.t('station.notFound', {
          lang,
        });
        throw new BadRequestException(message);
      }

      nBicycle.station = station;
    }
    if (lockId) {
      const lock: Lock = await getRepository(Lock).findOne({
        where: { id: lockId },
      });
      if (!lock) {
        const message: string = await this.i18n.t('lock.notFound', {
          lang,
        });
        throw new BadRequestException(message);
      }
      if (!lock.isActive) {
        const message: string = await this.i18n.t('lock.notActive', { lang });
        throw new BadRequestException(message);
      }

      nBicycle.locks = [lock];
    }

    return await this.bicycleRepository.save(nBicycle);
  }

  async find(query: ListBicycleDto): Promise<List<Bicycle>> {
    const {
      sortBy = SortByBicycle.ID,
      orderBy = OrderBy.DESC,
      isActive,
      status,
      isCharge,
      lockStatus,
      organizationId,
      search,
    } = query;

    const { page, limit, skip } = pageParams(query);

    const queryBuilder: SelectQueryBuilder<Bicycle> = this.bicycleRepository
      .createQueryBuilder('bicycle')
      .leftJoinAndSelect('bicycle.station', 'station')
      .leftJoinAndSelect('station.organization', 'organization')
      .leftJoinAndSelect('bicycle.locks', 'locks')
      .leftJoinAndSelect('locks.sim', 'sim');

    const trimSearch = search ? toLower(trim(search)) : null;
    if (trimSearch) {
      queryBuilder.andWhere(
        new Brackets((qb) => {
          qb.where(
            'LOWER(bicycle.name) LIKE :bSearch OR LOWER(bicycle.licensePlate) LIKE :bSearch OR sim.phone LIKE :bSearch',
            {
              bSearch: `%${trimSearch}%`,
            },
          );
        }),
      );
    }
    if (status) {
      queryBuilder.andWhere('bicycle.status = :bStatus', { bStatus: status });
    }
    if (typeof isActive !== 'undefined') {
      queryBuilder.andWhere('bicycle.isActive = :bIsActive', {
        bIsActive: isActive,
      });
    }
    if (typeof isCharge !== 'undefined') {
      queryBuilder.andWhere('locks.isCharge = :lIsCharge', {
        lIsCharge: isCharge,
      });
    }
    if (lockStatus) {
      queryBuilder.andWhere('locks.attempTurnOnGps <= :lStatus', {
        lStatus: bicycleStatusReadyRent,
      });
    }
    if (organizationId) {
      queryBuilder.andWhere('station.organizationId = :sOrganizationId', {
        sOrganizationId: Number(organizationId),
      });
    }

    const [data, total]: [Bicycle[], number] = await queryBuilder
      .orderBy(`bicycle.${sortBy}`, orderBy)
      .skip(skip)
      .take(limit)
      .getManyAndCount();

    return toList([data, total], page, limit);
  }

  async findOne(
    id: number,
    lang: string,
    query?: DetailBicycleDto,
  ): Promise<Bicycle> {
    const bicycle: Bicycle = await this.bicycleRepository.findOne({
      where: { id },
      relations: ['station', 'locks'],
    });

    if (!bicycle) {
      const message: string = await this.i18n.t('bicycle.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    if (query && query.lat && query.long && bicycle?.station?.id) {
      const { lat, long } = query;

      const station: Station =
        await this.stationService.findOneWithDistanceNotRelation(
          bicycle.station.id,
          lat,
          long,
        );

      bicycle.station = station;
    }

    return bicycle;
  }

  async findByName(query: FindByNameDto) {
    const { name } = query;
    return await this.bicycleRepository
      .createQueryBuilder('bicycle')
      .where('LOWER(bicycle.name) LIKE LOWER(:bName)', { bName: `%${name}%` })
      .andWhere('bicycle.status IN (:...bStatus)', {
        bStatus: [Status.LOCKED, Status.UNLOCKED],
      })
      .andWhere('bicycle.isActive = TRUE')
      .orderBy('bicycle.id', 'DESC')
      .getMany();
  }

  async findByCondition(
    condition: Record<string, string | number>,
  ): Promise<Bicycle> {
    return await this.bicycleRepository.findOne(condition);
  }

  async update(
    id: number,
    {
      name,
      description,
      licensePlate,
      stationId,
      isActive,
      lockId,
      color,
      dateOfMaintain,
      dateOfUse,
      productionDate,
      state,
      vendor,
    }: UpdateBicycleDto,
    lang: string,
  ): Promise<Bicycle> {
    return await this.bicycleRepository.manager
      .transaction(async (txManager: EntityManager) => {
        const bicycle: Bicycle = await this.findOne(id, lang);
        const isBicycleRenting =
          await this.rentService.checkBicycleIsRented(id);
        if (isBicycleRenting) {
          const message: string = await this.i18n.t('bicycle.notUpdate', {
            lang,
          });
          throw new BadRequestException(message);
        }

        const trimName: string = trim(name);
        const trimPlate: string = trim(licensePlate);
        if (trimName && trimName !== bicycle.name) {
          bicycle.name = trimName;
        }

        if (trimPlate && bicycle.licensePlate !== trimPlate) {
          const existLicense: Bicycle = await this.bicycleRepository.findOne({
            where: {
              licensePlate: trimPlate,
              id: Not(bicycle.id),
            },
          });
          if (existLicense) {
            const message: string = await this.i18n.t(
              'bicycle.exist.licensePlate',
              {
                lang,
              },
            );
            throw new BadRequestException(message);
          }

          bicycle.licensePlate = trimPlate;
        }
        if (trim(description) && trim(description) !== bicycle.description) {
          bicycle.description = trim(description);
        }
        if (typeof isActive !== 'undefined' && bicycle.isActive !== isActive) {
          bicycle.isActive = isActive;
        }
        if (stationId && stationId !== bicycle?.station?.id) {
          const station: Station = await this.stationService.findByCondition({
            id: stationId,
          });
          if (!station) {
            const message: string = await this.i18n.t('station.notFound', {
              lang,
            });
            throw new BadRequestException(message);
          }

          bicycle.station = station;
        }
        if (lockId) {
          const lock: Lock = await getRepository(Lock).findOne({
            where: { id: lockId },
            relations: ['bicycle'],
          });
          // check lock is in bicycle be rented.
          if (!lock) {
            const message: string = await this.i18n.t('lock.notFound', {
              lang,
            });
            throw new BadRequestException(message);
          }
          if (!lock.isActive) {
            const message: string = await this.i18n.t('lock.notActive', {
              lang,
            });
            throw new BadRequestException(message);
          }
          if (lock.bicycle?.status === Status.RENTAL) {
            const message: string = await this.i18n.t('lock.bicycleRented', {
              lang,
            });
            throw new BadRequestException(message);
          }

          bicycle.locks = [lock];
        }
        if (color) {
          bicycle.color = color;
        }
        if (vendor) {
          bicycle.vendor = vendor;
        }
        if (productionDate) {
          const validDate = dayjs(productionDate).isValid();
          bicycle.productionDate = validDate
            ? dayjs(productionDate).toDate()
            : bicycle.productionDate;
        }
        if (dateOfUse) {
          const validDate = dayjs(dateOfUse).isValid();
          bicycle.dateOfUse = validDate
            ? dayjs(dateOfUse).toDate()
            : bicycle.dateOfUse;
        }
        if (dateOfMaintain) {
          const validDate = dayjs(dateOfMaintain).isValid();
          bicycle.dateOfMaintain = validDate
            ? dayjs(dateOfMaintain).toDate()
            : bicycle.dateOfMaintain;
        }
        if (state) {
          bicycle.state = state;
        }

        return await txManager.getRepository(Bicycle).save(bicycle);
      })
      .catch((err) => {
        if (err?.status === HttpStatus.BAD_REQUEST) {
          throw err;
        }

        throw new BadRequestException(err?.message ?? err);
      });
  }

  async remove(id: number, lang: string) {
    try {
      const bicycle = await this.bicycleRepository.findOne({
        where: { id: Number(id) },
        relations: ['locks', 'station'],
      });
      if (!bicycle) {
        const message: string = await this.i18n.t('bicycle.notFound', {
          lang,
        });

        throw new BadRequestException(message);
      }
      bicycle.locks = [];
      bicycle.station = null;
      bicycle.licensePlate = `del-${bicycle.licensePlate}`;
      bicycle.deletedAt = dayjs().toDate();
      await this.bicycleRepository.save(bicycle);

      return true;
    } catch (error) {
      console.log('🛑️ ~ Errors [remove bicycle]', error);
      throw error;
    }
  }
}
