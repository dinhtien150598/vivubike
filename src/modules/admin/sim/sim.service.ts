import { getRepository } from '@common/utils/legacy-repository';
import { Injectable, BadRequestException, HttpStatus } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Brackets,
  EntityManager,
  Not,
  Repository,
  SelectQueryBuilder,
} from 'typeorm';
import SIM from './entities/sim.entity';
import { CreateSimDto } from './dto/create-sim.dto';
import { toLower, trim } from 'lodash';
import { I18nService } from 'nestjs-i18n';
import * as dayjs from 'dayjs';
import Lock from '@modules/lock/entities/lock.entity';
import { ListSIMDto, SortBySim } from './dto/list-sim.dto';
import { List } from '@common/utils/list-response';
import { OrderBy } from '@common/utils/order-by';
import { pageParams, toList } from '@common/utils/pagination';
import { UpdateSimDto } from './dto/update-sim.dto';

@Injectable()
export class SIMService {
  constructor(
    @InjectRepository(SIM)
    private simRepository: Repository<SIM>,
    private readonly i18n: I18nService,
  ) {}

  async create(payload: CreateSimDto, lang: string): Promise<SIM> {
    const {
      is_active,
      package_expired,
      package_price,
      package_register,
      phone,
      sim_added_date,
      sim_expired_date,
      sim_package,
      lockId,
    } = payload;
    const trimPhone = trim(phone);

    const existSIM = await this.simRepository.findOne({
      where: { phone: trimPhone },
    });
    if (existSIM) {
      const message: string = await this.i18n.t('sim.existed', { lang });

      throw new BadRequestException(message);
    }

    const nSim = new SIM();
    nSim.phone = trimPhone;
    nSim.is_active = is_active;
    nSim.package_price = package_price || 0;
    nSim.sim_package = sim_package || null;

    if (lockId) {
      const existLock = await getRepository(Lock).findOne({
        where: { id: lockId },
      });

      if (!existLock) {
        const message: string = await this.i18n.t('lock.notFound', { lang });

        throw new BadRequestException(message);
      }

      await getRepository(SIM).update({ lockId: lockId }, { lockId: null });
      nSim.lock = existLock;
    }

    if (sim_added_date) {
      nSim.sim_added_date = dayjs(sim_added_date).toDate();
    }
    if (sim_expired_date) {
      nSim.sim_expired_date = dayjs(sim_expired_date).toDate();
    }
    if (package_register) {
      nSim.package_register = dayjs(package_register).toDate();
    }
    if (package_expired) {
      nSim.package_expired = dayjs(package_expired).toDate();
    }

    return await this.simRepository.save(nSim);
  }

  async findAll(payload: ListSIMDto): Promise<List<SIM>> {
    const {
      orderBy = OrderBy.DESC,
      fromPackageExpired,
      toPackageExpired,
      is_active,
      sortBy = SortBySim.CREATED_AT,
      search,
    } = payload;

    const { page, limit, skip } = pageParams(payload);

    let queryBuilder: SelectQueryBuilder<SIM> = this.simRepository
      .createQueryBuilder('sim')
      .leftJoinAndSelect('sim.lock', 'lock');

    if (fromPackageExpired && toPackageExpired) {
      const fromDate = dayjs(fromPackageExpired)
        .endOf('day')
        .format('YYYY-MM-DD HH:mm:ss');
      const toDate = dayjs(toPackageExpired)
        .endOf('day')
        .format('YYYY-MM-DD HH:mm:ss');

      queryBuilder = queryBuilder.andWhere(
        'sim.package_expired >= :sFrom AND sim.package_expired <= :sTo',
        {
          sFrom: fromDate,
          sTo: toDate,
        },
      );
    }

    if (typeof is_active !== 'undefined') {
      queryBuilder = queryBuilder.andWhere(`sim.is_active = :simStatus`, {
        simStatus: is_active,
      });
    }

    const trimSearch = trim(search);
    if (trimSearch) {
      const lowerSearch = toLower(trimSearch);
      queryBuilder = queryBuilder.andWhere(
        new Brackets((qb) => {
          qb.where(
            'LOWER(sim.phone) LIKE :sSearch OR LOWER(sim.sim_package) LIKE :sSearch',
            { sSearch: `%${lowerSearch}%` },
          );
        }),
      );
    }

    const [sims, total]: [SIM[], number] = await queryBuilder
      .take(limit)
      .skip(skip)
      .orderBy(`sim.${sortBy}`, orderBy)
      .getManyAndCount();

    return toList([sims, total], page, limit);
  }

  async findOne(id: number, lang: string): Promise<SIM> {
    const existSim = await this.simRepository
      .createQueryBuilder('sim')
      .leftJoinAndSelect('sim.lock', 'lock')
      .leftJoinAndSelect('lock.bicycle', 'bicycle')
      .where(`sim.id = ${id}`)
      .getOne();

    if (!existSim) {
      const message: string = await this.i18n.t('sim.notFound', { lang });

      throw new BadRequestException(message);
    }

    return existSim;
  }

  async update(id: number, payload: UpdateSimDto, lang: string): Promise<SIM> {
    const {
      is_active,
      lockId,
      package_expired,
      package_register,
      package_price,
      phone,
      sim_package,
      sim_added_date,
      sim_expired_date,
    } = payload;

    return await this.simRepository.manager
      .transaction(async (transactionManager: EntityManager) => {
        const existSim = await this.simRepository.findOne({
          where: { id },
          relations: ['lock'],
        });
        if (!existSim) {
          const message: string = await this.i18n.t('sim.notFound', { lang });

          throw new BadRequestException(message);
        }

        if (lockId) {
          const existLock: Lock = await getRepository(Lock).findOne({
            where: { id: lockId },
          });
          if (!existLock) {
            const message: string = await this.i18n.t('lock.notFound', {
              lang,
            });

            throw new BadRequestException(message);
          }

          await getRepository(SIM).update(
            { id: Not(id), lockId: lockId },
            { lockId: null },
          );

          existSim.lock = existLock;
        }

        const trimPhone = trim(phone);
        if (trimPhone && trimPhone !== existSim.phone) {
          const duplicateSim = await this.simRepository.findOne({
            where: { phone: trimPhone, id: Not(id) },
          });

          if (duplicateSim) {
            const message: string = await this.i18n.t('sim.phoneExisted', {
              lang,
            });

            throw new BadRequestException(message);
          }

          existSim.phone = trimPhone;
        }

        if (typeof is_active !== 'undefined') {
          existSim.is_active = is_active;
        }
        if (package_price && package_price !== existSim.package_price) {
          existSim.package_price = package_price;
        }
        if (sim_package && sim_package !== existSim.sim_package) {
          existSim.sim_package = sim_package;
        }

        existSim.package_expired = package_expired
          ? dayjs(package_expired).toDate()
          : existSim.package_expired;
        existSim.package_register = package_register
          ? dayjs(package_register).toDate()
          : existSim.package_register;
        existSim.sim_added_date = sim_added_date
          ? dayjs(sim_added_date).toDate()
          : existSim.sim_added_date;
        existSim.sim_expired_date = sim_expired_date
          ? dayjs(sim_expired_date).toDate()
          : existSim.sim_expired_date;

        return await transactionManager.getRepository(SIM).save(existSim);
      })
      .catch(async (err) => {
        console.log('🛑️ ~ Errors updateSim', err);
        if (err?.status === HttpStatus.BAD_REQUEST) {
          throw err;
        } else {
          const message: string = await this.i18n.t('sim.errorUpdate', {
            lang,
          });

          throw new BadRequestException(message);
        }
      });
  }

  async deleteOne(id: number, lang: string): Promise<boolean> {
    try {
      const existSim = await this.simRepository.findOne({
        where: { id },
      });

      if (!existSim) {
        const message: string = await this.i18n.t('sim.notFound', { lang });

        throw new BadRequestException(message);
      }
      await this.simRepository.delete(Number(id));

      return true;
    } catch (error) {
      console.log('🛑️ ~ Errors [delete sim]', error);
      throw error;
    }
  }
}
