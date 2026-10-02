import { getRepository } from '@common/utils/legacy-repository';
import { HttpService } from '@nestjs/axios';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import * as dayjs from 'dayjs';
import { Brackets, EntityManager, In, LessThan } from 'typeorm';
import { SYSTEM_CONFIG } from '@common/constants/system-config.constant';
import { JobRegisterName } from '@common/constants/task.constant';
import { getDistance, promiseDelay100ms } from '@common/utils/common';
import { getLockCommand } from '@common/utils/lock-command';
import { Status } from '../bicycle/bicycle.constants';
import Bicycle from '../bicycle/entities/bicycle.entity';
import JobRegister from '../job-register/entities/job-register.entity';
import { JobRegisterService } from '../job-register/job-register.service';
import Lock from '../lock/entities/lock.entity';
import { Log } from '../logs/entities/log.entity';
import { LogsService } from '../logs/logs.service';
import { MoMoPayment } from '../payment/momo';
import { PaymentService } from '../payment/payment.service';
import { VTCPayPayment } from '../payment/vtcpay';
import { RedisService } from '@shared/redis/redis.service';
import { RentStatus } from '../rent/rent.constant';
import { SystemConfigService } from '../system-config/system-config.service';
import { SystemConfig } from '../system-config/entities/system-config.entity';
import Station from '../station/entities/station.entity';

@Injectable()
export class TaskService implements OnModuleInit {
  private readonly logger = new Logger(TaskService.name);
  private readonly VTCPay = new VTCPayPayment();
  private readonly MoMo = new MoMoPayment();

  constructor(
    private readonly httpService: HttpService,
    private readonly logsService: LogsService,
    private readonly paymentService: PaymentService,
    private readonly systemConfigService: SystemConfigService,
    private readonly jobRegisterService: JobRegisterService,
    private readonly redisService: RedisService,
  ) {}

  // ======= init ============
  async onModuleInit() {
    await this.initJobRegister();
  }

  async initJobRegister() {
    const listJobName = Object.keys(JobRegisterName);
    await Promise.all(
      listJobName.map(async (key) => {
        const name = JobRegisterName[key];
        const job = await getRepository(JobRegister).findOne({
          where: { name },
        });

        if (!job) {
          const nJob = new JobRegister();
          nJob.name = name;
          nJob.is_process = false;
          nJob.processAt = null;

          await getRepository(JobRegister).save(nJob);

          return;
        }

        return;
      }),
    );
  }

  // ========== job ===================
  /**
   * @NewModel
   * @WHAT :
   * Xe được thuê:
   * -- Cập nhật vị trí realtime của khóa khi gần trạm (trong khoảng cách 500m)
   * + Khóa trong bán kính -> bật realtime gps 1p/lần
   * + Khóa ngoài bán kính -> 3p/lần
   */
  @Cron('55 */3 * * * *')
  async positionIntervalRengting() {
    this.logger.debug('Cron positionIntervalRengting');
    const start = Date.now();
    const rentBicycle: Bicycle[] = await getRepository(Bicycle)
      .createQueryBuilder('bicycle')
      .leftJoinAndSelect('bicycle.locks', 'locks')
      .leftJoinAndSelect('bicycle.rent', 'rent')
      .where(
        new Brackets((qb) => {
          qb.where(
            'bicycle.status = :bStatusRental OR bicycle.status = :bStatusTemporary',
            {
              bStatusRental: Status.RENTAL,
              bStatusTemporary: Status.TEMPORARY,
            },
          );
        }),
      )
      .andWhere(
        new Brackets((qb) => {
          qb.where(
            'rent.status = :rStatusActive OR rent.status = :rStatusTemporary',
            {
              rStatusActive: RentStatus.ACTIVE,
              rStatusTemporary: RentStatus.TEMPORARY,
            },
          );
        }),
      )
      .select([
        'bicycle.id',
        'bicycle.status',
        'locks.id',
        'locks.IMEI',
        'locks.lat',
        'locks.long',
        'locks.lastTurnOnGps',
        'rent.id',
        'rent.status',
      ])
      .getMany();

    const redisKey = `list_station_data`;
    const stationsData = await this.redisService.getValue(redisKey);
    const stations: { id: number; lat: number; long: number }[] =
      JSON.parse(stationsData);

    try {
      let lengthLockProcess = 0;
      for await (const bicycle of rentBicycle) {
        // await promiseDelay100ms();
        const lock = bicycle.locks[0];
        if (!lock) continue;

        // chỉ thuê
        const systemConfig = await this.systemConfigService.findOne();
        if (bicycle.status === Status.RENTAL) {
          const distanceLock = this.sortDistanceLockWithStation(
            { lat: lock.lat, long: lock.long },
            stations,
          );
          const block_distance_station =
            systemConfig.block_distance_station ||
            SYSTEM_CONFIG.block_distance_station;
          const inRangeGpsInterval =
            distanceLock?.distance &&
            distanceLock.distance <= block_distance_station
              ? true
              : false;

          const diffLastUnlockedTime = dayjs().diff(
            dayjs(lock.lastUnlockTime).toDate(),
            'minute',
          );
          // trong phạm vi trạm
          if (inRangeGpsInterval && diffLastUnlockedTime > 5) {
            const second_position_interval_scan_qr =
              systemConfig.second_position_interval_scan_qr ||
              SYSTEM_CONFIG.second_position_interval_scan_qr;
            lengthLockProcess += 1;

            await getLockCommand({
              command: `/position-interval/${second_position_interval_scan_qr}`,
              IMEI: lock.IMEI,
              httpService: this.httpService,
              method: 'post',
              isNewModel: true,
            });
          }
        }
      }
      this.logger.debug(`🚀️ ~ time exec syncRealtimeGpsLock:::`, {
        timeExec: Date.now() - start,
        lengthLockProcess,
      });
    } catch (error) {
      console.log('[syncRealtimeGpsLock]🛑️ ~ Errors ', error);
    }
  }

  /**
   * @WHAT :
   * -
   */
  // job start at every hour and 1 minute and 5 seconds
  @Cron('5 1 0-23/1 * * *')
  async removeLogsBefore12Hours() {
    const start = Date.now();
    const endDate: Date = dayjs().subtract(12, 'hour').toDate();

    const logs = await getRepository(Log).find({
      where: { created_at: LessThan(endDate) },
      select: ['id'],
    });
    const logIds: number[] = logs.map((log: Log) => log.id);

    const resultDelete = await getRepository(Log).delete({
      id: In(logIds),
    });

    this.logger.debug('exec removeLogsDayBefore', {
      timeExec: Date.now() - start,
      deleteAffected: resultDelete.affected,
    });
  }

  // ====== queue ==========
  async queueSyncBicycleInStation(IMEI: string) {
    try {
      const lock = await getRepository(Lock).findOne({
        where: { IMEI },
        relations: ['bicycle'],
      });
      if (!lock || !lock?.bicycle) return;

      const bicycle = lock.bicycle;
      const systemConfig = await this.redisService.getValue('system_config');
      let config: SystemConfig;
      if (systemConfig) {
        config = JSON.parse(systemConfig) as SystemConfig;
      } else {
        config = await this.systemConfigService.findOne();
      }

      const key = `bicycle_in_station:${bicycle.id}`;
      let datetimeSyncBicycle = await this.redisService.getValue(key);
      if (!datetimeSyncBicycle) {
        // set datetime sync bicycle
        datetimeSyncBicycle = dayjs().toISOString();
        await this.redisService.setValue(key, datetimeSyncBicycle);
      }

      const diffTime = dayjs().diff(
        dayjs(datetimeSyncBicycle).toDate(),
        'second',
      );
      if (diffTime < 15) return;

      const stationDataKey = `list_station_data`;
      let stationData = await this.redisService.getValue(stationDataKey);
      if (!stationData) {
        const listStation = await getRepository(Station).find({
          where: { isActive: true },
        });
        stationData = listStation.map((s) => {
          return { id: s.id, lat: s.lat, long: s.long };
        });

        await this.redisService.setValue(
          stationDataKey,
          JSON.stringify(stationData),
        );
      }
      const stations = JSON.parse(stationData);

      const distanceBicycleAndStation: { id: number; distance: number }[] =
        stations
          .map((s) => {
            const distance = getDistance(
              { lat: s.lat, long: s.long },
              { lat: lock.lat, long: lock.long },
            );

            return {
              id: s.id,
              distance,
            };
          })
          .sort((a, b) => a?.distance - b?.distance);

      const firstStation = distanceBicycleAndStation[0];
      if (
        firstStation &&
        firstStation.distance <= config.block_distance_bicycle_in_station
      ) {
        // sync bicycle in station
        if (bicycle.stationId !== firstStation.id) {
          bicycle.stationId = firstStation.id;
          await getRepository(Bicycle).save(bicycle);
        }
      }

      await this.redisService.setValue(key, dayjs().toISOString());
    } catch (error) {
      console.log('[queueSyncBicycleInStation]🛑️ ~ Errors ', error);
    }
  }

  //  ====== func =========
  // for calculate
  sortDistanceLockWithStation(
    start: { lat: number; long: number },
    stations: { id: number; lat: number; long: number }[],
  ) {
    const stationDistance = stations
      .map((i) => {
        const distance = getDistance(
          { lat: start.lat, long: start.long },
          { lat: i.lat, long: i.long },
        );
        return {
          id: i.id,
          distance,
        };
      })
      .filter((s) => s)
      .sort((a, b) => a.distance - b.distance);

    return stationDistance.length ? stationDistance[0] : null;
  }
}
