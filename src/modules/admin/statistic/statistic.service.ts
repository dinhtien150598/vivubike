import { getRepository } from '@common/utils/legacy-repository';
import { BadRequestException, Injectable } from '@nestjs/common';
import { SortByUser, StatisticUserDto } from './dto/statistic-user.dto';
import { OrderBy } from '@common/utils/order-by';
import { In, SelectQueryBuilder } from 'typeorm';
import User from '@modules/user/entities/user.entity';
import * as dayjs from 'dayjs';
import {
  SortByStatisticType,
  StatisticRechargePointDto,
} from './dto/statistic-recharge-point.dto';
import Bill from '@modules/bill/entities/bill.entity';
import { BillAction } from '@modules/bill/bill.constant';
import {
  SortByDistanceLockStation,
  StatisticDistanceLockStationDto,
} from './dto/statistic-distance-lock-station.dto';
import Station from '@modules/station/entities/station.entity';
import { Timeout } from '@nestjs/schedule';
import { getDistance } from '@common/utils/common';
import Lock from '@modules/lock/entities/lock.entity';
import { PaymentStatus } from '@modules/payment/payment.constant';

@Injectable()
export class StatisticService {
  // constructor() {}

  async statisticUser(payload: StatisticUserDto) {
    const {
      fromDate,
      orderBy = OrderBy.DESC,
      page = 1,
      pageSize = 10,
      sortBy = SortByUser.CREATED_AT,
      toDate,
    } = payload;

    let nPage: number = +page;
    if (nPage < 1) {
      nPage = 1;
    }

    const limit: number = +pageSize;
    const skip: number = (nPage - 1) * limit;

    let queryBuilder: SelectQueryBuilder<User> = await getRepository(User)
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.kyc', 'kyc');

    if (fromDate && toDate) {
      const from = dayjs(fromDate).startOf('day').format('YYYY-MM-DD HH:mm:ss');
      const to = dayjs(toDate).startOf('day').format('YYYY-MM-DD HH:mm:ss');
      queryBuilder = queryBuilder
        .andWhere('user.createdAt > :fromDate', { fromDate: from })
        .andWhere('user.createdAt < :toDate', { toDate: to });
    }

    const [users, total]: [User[], number] = await queryBuilder
      .take(limit)
      .skip(skip)
      .orderBy(`user.${sortBy}`, orderBy)
      .getManyAndCount();

    const data: User[] = users.map((user: User) => {
      const kyc = user.kyc.sort((a, b) => b.id - a.id);
      user.kyc = kyc.length > 0 ? [kyc[0]] : [];

      return user;
    });

    return {
      data: data,
      page: nPage,
      pageSize: limit,
      total: total,
      totalPage: Math.ceil(total / limit),
    };
  }

  async statisticRechargePoint(payload: StatisticRechargePointDto) {
    const {
      // page = 1,
      // pageSize = 10,
      fromDate,
      toDate,
      orderBy = OrderBy.ASC,
      sortBy = SortByStatisticType.DAY,
    } = payload;
    // Whitelist the unit — sortBy ends up inside date_trunc().
    const ALLOWED_TRUNC_UNITS: Record<string, string> = {
      day: 'day',
      week: 'week',
      month: 'month',
    };
    const truncUnit = ALLOWED_TRUNC_UNITS[String(sortBy).toLowerCase()];
    if (!truncUnit) {
      throw new BadRequestException('Invalid statistic group-by.');
    }
    const dateTrunc = `date_trunc('${truncUnit}', bill."createdAt")`;

    let queryStatisticByType = getRepository(Bill)
      .createQueryBuilder('bill')
      .leftJoin('bill.payment', 'payment')
      .where(`bill.action = '${BillAction.RECHARGE_POINT}'`)
      .andWhere('payment.id IS NOT NULL')
      .andWhere('payment.status = :pStatus', {
        pStatus: PaymentStatus.SUCCESSFULLY,
      });

    let querySumTotal = getRepository(Bill)
      .createQueryBuilder('bill')
      .where(`bill.action = '${BillAction.RECHARGE_POINT}'`);

    if (fromDate && toDate) {
      const from = dayjs(fromDate).startOf('day').format('YYYY-MM-DD HH:mm:ss');
      const to = dayjs(toDate).endOf('day').format('YYYY-MM-DD HH:mm:ss');
      queryStatisticByType = queryStatisticByType.andWhere(
        `${dateTrunc} > '${from}' AND ${dateTrunc} < '${to}'`,
      );

      querySumTotal = querySumTotal.andWhere(
        `bill.createdAt > '${from}' AND bill.createdAt < '${to}'`,
      );
    }

    const respStatistic: { date_trunc: string; sum: number }[] =
      await queryStatisticByType
        .select([dateTrunc, 'sum(amount)'])
        .groupBy(dateTrunc)
        .orderBy(dateTrunc, orderBy)
        .getRawMany();

    const respTotal: { sum: number }[] = await querySumTotal
      .select(['sum(amount)'])
      .getRawMany();

    const mapperData = respStatistic.map((item) => {
      const month = dayjs(item.date_trunc).get('month');
      const day = dayjs(item.date_trunc).get('day');

      return {
        sum: item.sum,
        datetime: item.date_trunc,
        month,
        day,
      };
    });

    const total = respTotal[0].sum;

    const result = {
      data: mapperData,
      total: total,
    };

    return result;
  }

  // @Timeout(3000)
  async statisticDistanceLockAndStation(
    payload: StatisticDistanceLockStationDto,
  ) {
    const {
      page = 1,
      pageSize = 10,
      sortBy = SortByDistanceLockStation.ID,
      orderBy = OrderBy.DESC,
    } = payload;

    let nPage: number = +page;
    if (nPage < 1) {
      nPage = 1;
    }

    const limit: number = +pageSize;
    const skip: number = (nPage - 1) * limit;

    // if (stationIds || lockIds) {
    //   if (lockIds) {
    //     const locks = await getRepository(Lock)
    //       .createQueryBuilder('lock')
    //       .leftJoinAndSelect('lock.bicycle', 'bicycle')
    //       .leftJoinAndSelect('bicycle.station', 'station')
    //       .leftJoinAndSelect('station.organization', 'organization')
    //       .where('lock.id IN (:...lId)', { lId: lockIds })
    //       .orderBy('lock.id', 'DESC')
    //       .getMany();
    //     const mapperLock = locks
    //       .map((lock) => {
    //         const station = lock.bicycle?.station;
    //         if (!station) return;

    //         const pickData = {
    //           id: station.id,
    //           name: station.name,
    //           lat: station.lat,
    //           long: station.long,
    //           address: station.address,
    //           isActive: station.isActive,
    //           parking: station.parking,
    //           park_limit: station.park_limit,
    //           openTime: station.openTime,
    //           closeTime: station.closeTime,
    //           organization: station.organization
    //             ? {
    //                 id: station.organization.id,
    //                 name: station.organization.code,
    //               }
    //             : null,
    //         };
    //         const distance = getDistance(
    //           { lat: lock.lat, long: lock.long },
    //           {
    //             lat: station.lat,
    //             long: station.long,
    //           },
    //         );
    //         const bicycle = lock.bicycle;
    //         const bicycles = {
    //           id: bicycle.id,
    //           name: bicycle.name,
    //           status: bicycle.status,
    //           locks: {
    //             id: lock.id,
    //             IMEI: lock.IMEI,
    //             code: lock.code,
    //             lat: lock.lat,
    //             long: lock.long,
    //             lastTurnOnGps: lock.lastTurnOnGps
    //               ? dayjs(lock.lastTurnOnGps).toDate()
    //               : null,
    //           },
    //           distance,
    //         };

    //         return {
    //           ...pickData,
    //           bicycles: [bicycles],
    //         };
    //       })
    //       .filter((v) => v);

    //     return mapperLock;
    //   }

    //   if (stationIds) {
    //     const listStation = await getRepository(Station)
    //       .createQueryBuilder('station')
    //       .leftJoinAndSelect('station.bicycles', 'bicycles')
    //       .leftJoinAndSelect('bicycles.locks', 'locks')
    //       .leftJoinAndSelect('station.organization', 'organization')
    //       .orderBy('station.id', 'DESC')
    //       .getMany();
    //   }
    // }

    const [listStation, total] = await getRepository(Station)
      .createQueryBuilder('station')
      .leftJoinAndSelect('station.bicycles', 'bicycles')
      .leftJoinAndSelect('bicycles.locks', 'locks')
      .leftJoinAndSelect('station.organization', 'organization')
      .orderBy(`station.${sortBy}`, orderBy)
      .skip(skip)
      .take(limit)
      .getManyAndCount();
    const mapperStation = listStation.map((station) => {
      const pickData = {
        id: station.id,
        name: station.name,
        lat: station.lat,
        long: station.long,
        address: station.address,
        isActive: station.isActive,
        parking: station.parking,
        park_limit: station.park_limit,
        openTime: station.openTime,
        closeTime: station.closeTime,
        organization: station.organization
          ? {
              id: station.organization.id,
              name: station.organization.code,
            }
          : null,
      };
      const bicycles = station.bicycles;
      if (!bicycles.length) {
        return {
          ...pickData,
          bicycles: [],
        };
      }

      const mapperBicycle = bicycles.map((bicycle) => {
        const locks = bicycle.locks[0];
        if (!locks || !locks?.lat || !locks?.long) {
          return {
            id: bicycle.id,
            name: bicycle.name,
            status: bicycle.status,
            locks: null,
          };
        }

        const distance = getDistance(
          { lat: locks.lat, long: locks.long },
          {
            lat: station.lat,
            long: station.long,
          },
        );

        return {
          id: bicycle.id,
          name: bicycle.name,
          status: bicycle.status,
          locks: {
            id: locks.id,
            IMEI: locks.IMEI,
            code: locks.code,
            lat: locks.lat,
            long: locks.long,
            lastTurnOnGps: locks.lastTurnOnGps
              ? dayjs(locks.lastTurnOnGps).toDate()
              : null,
          },
          distance,
        };
      });

      return {
        ...pickData,
        bicycles: mapperBicycle,
      };
    });

    return {
      data: mapperStation,
      page: nPage,
      pageSize: limit,
      total,
      totalPage: Math.ceil(total / limit),
    };
  }
}
