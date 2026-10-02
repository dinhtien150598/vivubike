import { getRepository } from '@common/utils/legacy-repository';
import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import * as dayjs from 'dayjs';
import { Brackets, EntityManager, In, LessThan } from 'typeorm';
import { SYSTEM_CONFIG } from '@common/constants/system-config.constant';
import { getDistance } from '@common/utils/common';
import { LockCommandService } from '@shared/lock-command/lock-command.service';
import { Status } from '../bicycle/bicycle.constants';
import Bicycle from '../bicycle/entities/bicycle.entity';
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
import Tracking from '../tracking/entities/tracking.entity';

/**
 * Legacy @Cron housekeeping (GPS interval near stations, log retention).
 * The trip lifecycle jobs (warning-end-rent, position interval reset,
 * auto-cancel/overtime sweeps) moved to BullMQ in Phase 1 — see
 * rent/trip-maintenance.service. The job_register DB table is no longer
 * seeded or read; the table itself stays (schema compatibility).
 */
@Injectable()
export class TaskService {
  private readonly logger = new Logger(TaskService.name);
  private readonly VTCPay = new VTCPayPayment();
  private readonly MoMo = new MoMoPayment();

  constructor(
    private readonly lockCommandService: LockCommandService,
    private readonly logsService: LogsService,
    private readonly paymentService: PaymentService,
    private readonly systemConfigService: SystemConfigService,
    private readonly redisService: RedisService,
  ) {}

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
  async positionIntervalNearStation() {
    this.logger.debug('Cron positionIntervalNearStation');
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

            await this.lockCommandService.positionInterval(
              lock.IMEI,
              second_position_interval_scan_qr,
            );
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
    // bigint ids hydrate as strings (composite PK since 4.3 partitioning)
    const logIds: string[] = logs.map((log: Log) => log.id);

    const resultDelete = await getRepository(Log).delete({
      id: In(logIds),
    });

    this.logger.debug('exec removeLogsDayBefore', {
      timeExec: Date.now() - start,
      deleteAffected: resultDelete.affected,
    });
  }

  /**
   * Task 3.5 — Tracking retention: GPS points older than
   * TRACKING_RETENTION_DAYS (default 90; 0 disables) are deleted in
   * batches so a backlog never holds the table in one huge statement.
   * Postgres has no DELETE ... LIMIT — batch via delete-by-subselect,
   * RETURNING id to count what each pass removed. Batches of 5000,
   * capped at 1000 batches per hourly run (5M rows); a larger backlog
   * simply continues next hour.
   *
   * Batches of 5000, capped at 1000 batches per hourly run (5M rows); a
   * larger backlog simply continues next hour.
   *
   * 4.3 — tracking/log are now monthly RANGE-partitioned tables (composite
   * PK id + createdAt); the batch delete prunes partitions via "createdAt".
   */
  @Cron('40 2 0-23/1 * * *')
  async removeTrackingOlderThanRetention(): Promise<void> {
    const days = Number(process.env.TRACKING_RETENTION_DAYS ?? 90);
    if (!Number.isFinite(days) || days <= 0) {
      this.logger.debug(
        '[tracking-retention] disabled (TRACKING_RETENTION_DAYS <= 0)',
      );
      return;
    }

    const start = Date.now();
    const cutoff: Date = dayjs().subtract(days, 'day').toDate();
    const BATCH_SIZE = 5000;
    const MAX_BATCHES = 1000;
    let deletedTotal = 0;

    try {
      for (let batch = 0; batch < MAX_BATCHES; batch++) {
        // Postgres has no DELETE ... LIMIT — batch via delete-by-subselect,
        // matching victims on the full composite PK (id, "createdAt") since
        // 4.3 partitioning (id alone is no longer the PK). Both the victim
        // scan and the delete prune partitions by "createdAt".
        const deletedRows: { id: string }[] = await getRepository(
          Tracking,
        ).query(
          `DELETE FROM "tracking" AS t
           USING (
             SELECT "id", "createdAt" FROM "tracking"
             WHERE "createdAt" < $1 LIMIT $2
           ) AS v
           WHERE t."id" = v."id" AND t."createdAt" = v."createdAt"
           RETURNING t."id"`,
          [cutoff, BATCH_SIZE],
        );
        const affected = Array.isArray(deletedRows) ? deletedRows.length : 0;
        deletedTotal += affected;
        if (affected < BATCH_SIZE) break;
      }

      if (deletedTotal > 0) {
        this.logger.log(
          `[tracking-retention] deleted ${deletedTotal} tracking rows older than ${days}d`,
        );
      }
      this.logger.debug('exec removeTrackingOlderThanRetention', {
        timeExec: Date.now() - start,
        deleteAffected: deletedTotal,
      });
    } catch (error) {
      console.log('[tracking-retention]🛑️ ~ Errors ', error);
    }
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
