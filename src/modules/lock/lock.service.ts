import { getRepository } from '@common/utils/legacy-repository';
import { RABBITMQ_CLIENT } from '@shared/rabbitmq/rabbitmq.constants';
import { Status } from '@modules/bicycle/bicycle.constants';
import Bicycle from '@modules/bicycle/entities/bicycle.entity';
import { FileService } from '@modules/file/file.service';
import { SupabaseStorage } from '@shared/supabase/supabase-storage';
import { HttpService } from '@nestjs/axios';
import {
  BadRequestException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { InjectRepository } from '@nestjs/typeorm';
import {
  averageGeolocation,
  getBattery,
  getDistance,
  parseLatLngLocation,
  promiseDelay2s,
} from '@common/utils/common';
import { List } from '@common/utils/list-response';
import { OrderBy } from '@common/utils/order-by';
import { pageParams, toList } from '@common/utils/pagination';
import * as dayjs from 'dayjs';
import * as fs from 'fs';
import { toLower, trim } from 'lodash';
import { I18nService } from 'nestjs-i18n';
import * as QRCode from 'qrcode';
import { Brackets, Not, Repository, SelectQueryBuilder } from 'typeorm';
import { SYSTEM_CONFIG } from '@common/constants/system-config.constant';
import { LockCommandService } from '@shared/lock-command/lock-command.service';
import {
  JOB_POSITION_INTERVAL_RESET,
  QUEUE_TRIP_JOBS,
} from '@shared/queue/queue.constants';
import { QueueService } from '@shared/queue/queue.service';
import SIM from '@modules/admin/sim/entities/sim.entity';
import { Log } from '../logs/entities/log.entity';
import Station from '../station/entities/station.entity';
import { SystemConfigService } from '../system-config/system-config.service';
import { CreateLockMessageDto } from './dto/create-lock-message.dto';
import { CreateLockDto } from './dto/create-lock.dto';
import {
  DistanceLockStationDto,
  SortByLogPackage,
} from './dto/distance-lock-station.dto';
import { ListLockDto, LockStatus, SortByLock } from './dto/list-lock.dto';
import { UpdateLockDto } from './dto/update-lock.dto';
import Lock from './entities/lock.entity';
import { ProtocolLock } from './lock.constant';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { ListAllPackageLockDto } from './dto/list-all-package-lock.dto';

const { LOCK_QR_URL, UPLOAD_FOLDER } = process.env;

@Injectable()
export class LockService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(LockService.name);

  /**
   * Task 3.5 — telemetry write-behind: packets for one IMEI within this
   * window collapse into a single Lock UPDATE (last-write-wins per
   * field) instead of one UPDATE per packet.
   */
  private static readonly LOCK_WRITE_FLUSH_MS = 2_000;
  /**
   * Task 3.5 — sync_status_user_rent emit throttle for the
   * HEARTBEAT/LOCK_STATUS/POSITION protocols (LOCK/UNLOCK always emit —
   * they drive the rent state machine).
   */
  private static readonly SYNC_EMIT_THROTTLE_MS = 30_000;

  /** IMEI → pending collapsed UPDATE + its flush timer. */
  private pendingLockUpdates = new Map<
    string,
    { timer: NodeJS.Timeout; update: QueryDeepPartialEntity<Lock> }
  >();
  /** IMEI → last sync_status_user_rent emit (epoch ms) for the 30s throttle. */
  private lastSyncEmitAt = new Map<string, number>();

  constructor(
    @InjectRepository(Lock)
    private lockRepository: Repository<Lock>,
    @InjectRepository(Bicycle)
    private bicycleRepository: Repository<Bicycle>,
    private readonly i18n: I18nService,
    private readonly httpService: HttpService,
    private readonly lockCommandService: LockCommandService,
    private readonly queueService: QueueService,
    private readonly systemConfigService: SystemConfigService,
    @Inject(RABBITMQ_CLIENT)
    private client: ClientProxy,
    private readonly fileService: FileService,
  ) {}

  // ==========init=========
  async onModuleInit() {
    this.initLockQrImage();
  }

  /**
   * Task 3.5 — on graceful shutdown (enableShutdownHooks in main.ts),
   * flush whatever the write-behind buffer still holds: at most one
   * pending UPDATE per IMEI is lost on a hard kill, none on SIGTERM.
   */
  async onModuleDestroy(): Promise<void> {
    const entries = [...this.pendingLockUpdates.entries()];
    this.pendingLockUpdates.clear();
    for (const [, pending] of entries) clearTimeout(pending.timer);
    await Promise.all(
      entries.map(([imei, pending]) =>
        this.flushLockUpdate(imei, pending.update),
      ),
    );
    this.lastSyncEmitAt.clear();
  }

  /** True when this IMEI may emit sync_status_user_rent again (30s throttle). */
  private syncEmitThrottlePassed(IMEI: string): boolean {
    const last = this.lastSyncEmitAt.get(IMEI);
    return !last || Date.now() - last >= LockService.SYNC_EMIT_THROTTLE_MS;
  }

  /**
   * Merge a packet's fields into the write-behind buffer for IMEI
   * (last-write-wins per field). The first packet schedules the flush
   * deadline; later packets inside the window just merge into it.
   */
  private bufferLockUpdate(
    IMEI: string,
    update: QueryDeepPartialEntity<Lock>,
  ): void {
    const pending = this.pendingLockUpdates.get(IMEI);
    if (pending) {
      Object.assign(pending.update, update);
      return;
    }
    const timer = setTimeout(() => {
      const entry = this.pendingLockUpdates.get(IMEI);
      this.pendingLockUpdates.delete(IMEI);
      if (entry) void this.flushLockUpdate(IMEI, entry.update);
    }, LockService.LOCK_WRITE_FLUSH_MS);
    // A 2s telemetry flush must never be what keeps the process alive.
    timer.unref();
    this.pendingLockUpdates.set(IMEI, { timer, update: { ...update } });
  }

  /** Detach the IMEI's pending update (caller merges + flushes it). */
  private takePendingLockUpdate(IMEI: string): QueryDeepPartialEntity<Lock> {
    const pending = this.pendingLockUpdates.get(IMEI);
    if (pending) {
      clearTimeout(pending.timer);
      this.pendingLockUpdates.delete(IMEI);
      return pending.update;
    }
    return {};
  }

  /** One Lock UPDATE by IMEI; true when a row matched. */
  private async flushLockUpdate(
    IMEI: string,
    update: QueryDeepPartialEntity<Lock>,
  ): Promise<boolean> {
    try {
      const result = await getRepository(Lock).update({ IMEI }, update);
      return !!result?.affected;
    } catch (error) {
      this.logger.error(
        `[telemetry-buffer] Lock update failed for IMEI ${IMEI}: ${error?.message}`,
      );
      return false;
    }
  }

  async initLockQrImage() {
    const locks = await this.lockRepository.find();
    await Promise.all(
      locks.map(async (lock) => {
        await this.genQRLockCode(lock);
      }),
    );
  }

  async genQRLockCode(lock: Lock): Promise<string> {
    let qrUrl: string;
    try {
      if (this.fileService.driver === 'supabase') {
        // Cloud storage: upload the QR once; only regenerate when the
        // stored URL is not a cloud object or the lock code changed —
        // keeps boot from re-uploading the whole fleet.
        const isCurrent =
          SupabaseStorage.isSupabaseUrl(lock.qrCodeImage) &&
          lock.qrCodeImage.includes(`/${lock.code}.png`);
        if (!isCurrent) {
          qrUrl = await this.uploadLockQr(lock);
        } else {
          qrUrl = lock.qrCodeImage;
        }
        return qrUrl;
      }

      if (!lock.qrCodeImage) {
        // gen qr code
        const lockCode = lock.code;
        const lockMAC = lock.bluetoothMAC;
        const lockIMEI = lock.IMEI;
        const qrLink = `${LOCK_QR_URL}?lid=${lockCode}&mac=${lockMAC}&imei=${lockIMEI}`;
        const qrCodeBase64: string = await QRCode.toDataURL(qrLink);
        if (qrCodeBase64) {
          const rawQrCode = qrCodeBase64.split(',');
          const qrCodeData = rawQrCode[1];
          const mime = rawQrCode[0].match(/:(.*?);/)[1];
          const extendFile = mime.split('/')[1];

          const path = `${lockCode}.${extendFile}`;
          if (process.env.APP_ENV === 'production') {
            qrUrl = `${process.env.APP_URL}/${UPLOAD_FOLDER}/${path}`;
          } else {
            qrUrl = `${process.env.APP_URL}:${process.env.PORT}/${UPLOAD_FOLDER}/${path}`;
          }

          fs.writeFileSync(
            `${process.cwd()}/${UPLOAD_FOLDER}/${path}`,
            qrCodeData,
            'base64',
          );

          await this.lockRepository.update(
            { id: lock.id },
            { qrCodeImage: qrUrl },
          );
        }
      } else {
        const qrCodeImage = lock.qrCodeImage;
        const raw = qrCodeImage.split('/');
        const gNameFile = raw[raw.length - 1];
        const nameFile = gNameFile.split('.')[0];
        const extendFile = gNameFile.split('.')[1];
        const nameSave = `${lock.code}`;
        if (process.env.APP_ENV === 'production' && nameFile !== nameSave) {
          // thực hiện đổi tên file
          const oldPath = `${process.cwd()}/${UPLOAD_FOLDER}/${gNameFile}`;
          const newPath = `${process.cwd()}/${UPLOAD_FOLDER}/${nameSave}.${extendFile}`;
          fs.rename(oldPath, newPath, (err) => {
            if (err) {
              console.log(`🛑️ ~ Errors renameFile [lockId: ${lock.id}]`);
            }
          });
          qrUrl = `${process.env.APP_URL}/${UPLOAD_FOLDER}/${nameSave}.${extendFile}`;

          await this.lockRepository.update(
            { id: lock.id },
            { qrCodeImage: qrUrl },
          );
        }

        if (process.env.APP_ENV !== 'production' && nameFile !== nameSave) {
          // thực hiện đổi tên file
          const oldPath = `${process.cwd()}/${UPLOAD_FOLDER}/${gNameFile}`;
          const newPath = `${process.cwd()}/${UPLOAD_FOLDER}/${nameSave}.${extendFile}`;
          fs.rename(oldPath, newPath, (err) => {
            if (err) {
              console.log(`🛑️ ~ Errors renameFile [lockId: ${lock.id}]`);
            }
          });
          qrUrl = `${process.env.APP_URL}:${process.env.PORT}/${UPLOAD_FOLDER}/${nameSave}.${extendFile}`;

          await this.lockRepository.update(
            { id: lock.id },
            { qrCodeImage: qrUrl },
          );
        }
      }

      return qrUrl;
    } catch (error) {
      console.log(`🛑️ ~ Errors gen QRcode lock[id:${lock.id}]`, error);
      return qrUrl;
    }
  }

  /** Renders the lock QR as a PNG buffer and stores it on cloud storage. */
  private async uploadLockQr(lock: Lock): Promise<string> {
    const qrLink = `${LOCK_QR_URL}?lid=${lock.code}&mac=${lock.bluetoothMAC}&imei=${lock.IMEI}`;
    const qrCodeBase64: string = await QRCode.toDataURL(qrLink);
    const qrCodeData = qrCodeBase64.split(',')[1];
    const buffer = Buffer.from(qrCodeData, 'base64');
    const url = await this.fileService.uploadBuffer(
      buffer,
      `locks/${lock.code}.png`,
      'image/png',
    );
    await this.lockRepository.update({ id: lock.id }, { qrCodeImage: url });
    return url;
  }

  // ======= api =============
  async create(
    {
      code,
      bicycleId,
      isActive,
      password,
      bluetoothMAC,
      IMEI,
      simId,
      isNewModel,
    }: CreateLockDto,
    lang: string,
  ): Promise<Lock> {
    const trimCode: string = trim(code);
    const trimBluetoothMAC: string = trim(bluetoothMAC);
    const trimIMEI: string = trim(IMEI);

    if (!trimCode) {
      const message: string = await this.i18n.t('lock.codeRequired', {
        lang,
      });

      throw new BadRequestException(message);
    }
    if (!trimBluetoothMAC) {
      const message: string = await this.i18n.t('lock.bluetoothMACRequired', {
        lang,
      });

      throw new BadRequestException(message);
    }
    if (!trimIMEI) {
      const message: string = await this.i18n.t('lock.IMEIRequired', {
        lang,
      });

      throw new BadRequestException(message);
    }

    const findByCode: Lock = await this.lockRepository.findOne({
      where: { code: trimCode },
    });
    if (findByCode) {
      const message: string = await this.i18n.t('lock.codeExisted', {
        lang,
      });

      throw new BadRequestException(message);
    }

    const findByMAC: Lock = await this.lockRepository.findOne({
      where: { bluetoothMAC: trimBluetoothMAC },
    });
    if (findByMAC) {
      const message: string = await this.i18n.t('lock.bluetoothMACExisted', {
        lang,
      });

      throw new BadRequestException(message);
    }

    const findByIMEI: Lock = await this.lockRepository.findOne({
      where: { IMEI: trimIMEI },
    });
    if (findByIMEI) {
      const message: string = await this.i18n.t('lock.IMEIExisted', {
        lang,
      });

      throw new BadRequestException(message);
    }

    const nLock: Lock = new Lock();
    nLock.code = trimCode;
    nLock.IMEI = trimIMEI;
    nLock.bluetoothMAC = trimBluetoothMAC;
    nLock.password = password;
    nLock.isActive = isActive;

    if (bicycleId) {
      const bicycle: Bicycle = await this.bicycleRepository.findOne({
        where: { id: bicycleId },
      });
      nLock.bicycle = bicycle;

      const findLockGrantBicycle: Lock = await this.lockRepository.findOne({
        where: { bicycle: { id: bicycleId } },
      });
      if (findLockGrantBicycle) {
        await this.lockRepository.update(findLockGrantBicycle.id, {
          bicycle: null,
        });
      }
    }

    if (simId) {
      const existSim = await getRepository(SIM).findOne({
        where: { id: simId },
      });
      if (!existSim) {
        const message: string = await this.i18n.t('sim.notFound', {
          lang,
        });

        throw new BadRequestException(message);
      }

      nLock.sim = existSim;
    }
    if (typeof isNewModel === 'boolean') {
      nLock.isNewModel = isNewModel;
    }

    const saveLock = await this.lockRepository.save(nLock);
    const qrUrl = await this.genQRLockCode(saveLock);

    return {
      ...saveLock,
      qrCodeImage: qrUrl,
    };
  }

  async find(query: ListLockDto): Promise<List<Lock>> {
    const {
      sortBy = SortByLock.ID,
      orderBy = OrderBy.DESC,
      isActive,
      status,
      isCharge,
      isLocked,
      isNewModel,
      search,
    } = query;

    const { page, limit, skip } = pageParams(query);

    const queryBuilder: SelectQueryBuilder<Lock> = this.lockRepository
      .createQueryBuilder('lock')
      .leftJoinAndSelect('lock.bicycle', 'bicycle')
      .leftJoinAndSelect('lock.sim', 'sim');

    const trimSearch = trim(search);
    if (trimSearch) {
      const lowerSearch = toLower(trimSearch);
      queryBuilder.andWhere(
        new Brackets((qb) => {
          qb.where(
            'LOWER(lock.code) LIKE :lSearch OR LOWER(lock.bluetoothMAC) LIKE :lSearch OR LOWER(lock.IMEI) LIKE :lSearch OR LOWER(sim.phone) LIKE :lSearch',
            {
              lSearch: `%${lowerSearch}%`,
            },
          );
        }),
      );
    }
    if (typeof isActive !== 'undefined') {
      queryBuilder.andWhere('lock."isActive" = :lIsActive', {
        lIsActive: isActive,
      });
    }
    if (status) {
      if (status === LockStatus.READY) {
        queryBuilder.andWhere('lock.ready_use = :lStatus', {
          lStatus: true,
        });
      }
      if (status === LockStatus.UNAVAILABLE) {
        queryBuilder.andWhere('lock.ready_use = :lStatus', {
          lStatus: false,
        });
      }
    }
    if (typeof isCharge !== 'undefined') {
      queryBuilder.andWhere('lock.isCharge = :lIsCharge', {
        lIsCharge: isCharge,
      });
    }
    if (typeof isLocked !== 'undefined') {
      queryBuilder.andWhere('lock.isLocked = :lIsLocked', {
        lIsLocked: isLocked,
      });
    }
    if (typeof isNewModel !== 'undefined') {
      queryBuilder.andWhere('lock.isNewModel = :lIsNewModel', {
        lIsNewModel: isNewModel,
      });
    }

    const [data, total]: [Lock[], number] = await queryBuilder
      .orderBy(`lock.${sortBy}`, orderBy)
      .skip(skip)
      .take(limit)
      .getManyAndCount();
    const dataMapper = data.map((lock) => {
      delete lock.password;

      return lock;
    });

    return toList([dataMapper, total], page, limit);
  }

  async findOne(id: number, lang: string): Promise<Lock> {
    const lock: Lock = await getRepository(Lock)
      .createQueryBuilder('lock')
      .addSelect('lock.password')
      .leftJoinAndSelect('lock.bicycle', 'bicycle')
      .leftJoinAndSelect('lock.sim', 'sim')
      .where({ id })
      .getOne();
    if (!lock) {
      const message: string = await this.i18n.t('lock.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }
    delete lock.password;

    return lock;
  }

  async findByIMEI(IMEI: string, lang: string): Promise<Lock> {
    const lock = await this.lockRepository.findOne({
      where: { IMEI },
      relations: ['bicycle', 'sim', 'bicycle.station'],
    });
    if (!lock) {
      const message: string = await this.i18n.t('lock.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    return lock;
  }

  async update(
    id: number,
    {
      code,
      bicycleId,
      isActive,
      password,
      bluetoothMAC,
      IMEI,
      simId,
      isNewModel,
    }: UpdateLockDto,
    lang: string,
  ): Promise<Lock> {
    const trimCode: string = trim(code);
    const trimBluetoothMAC: string = trim(bluetoothMAC);
    const trimIMEI: string = trim(IMEI);

    const lock: Lock = await this.findOne(id, lang);
    if (lock?.bicycle && lock?.bicycle?.status !== Status.LOCKED) {
      const message: string = await this.i18n.t('lock.bicycleRented', { lang });

      throw new BadRequestException(message);
    }

    if (trimCode) {
      const findByCode: Lock = await this.lockRepository.findOne({
        where: {
          code: trimCode,
          id: Not(lock.id),
        },
      });
      if (findByCode) {
        const message: string = await this.i18n.t('lock.codeExisted', {
          lang,
        });

        throw new BadRequestException(message);
      }

      lock.code = trimCode;
    }
    if (trimBluetoothMAC) {
      const findByMAC: Lock = await this.lockRepository.findOne({
        where: {
          bluetoothMAC: trimBluetoothMAC,
          id: Not(lock.id),
        },
      });
      if (findByMAC) {
        const message: string = await this.i18n.t('lock.bluetoothMACExisted', {
          lang,
        });

        throw new BadRequestException(message);
      }

      lock.bluetoothMAC = trimBluetoothMAC;
    }
    if (IMEI) {
      const findByIMEI: Lock = await this.lockRepository.findOne({
        where: {
          IMEI: trimIMEI,
          id: Not(lock.id),
        },
      });
      if (findByIMEI) {
        const message: string = await this.i18n.t('lock.IMEIExisted', {
          lang,
        });

        throw new BadRequestException(message);
      }

      lock.IMEI = trimIMEI;
    }
    if (trim(password) && trim(password) !== lock.password) {
      lock.password = password;
    }
    if (typeof isActive !== 'undefined' && isActive !== lock.isActive) {
      lock.isActive = isActive;
    }
    if (simId) {
      const existSim = await getRepository(SIM).findOne({
        where: { id: simId },
      });
      if (!existSim) {
        const message: string = await this.i18n.t('sim.notFound', {
          lang,
        });

        throw new BadRequestException(message);
      }

      lock.sim = existSim;
    }
    try {
      if (bicycleId) {
        const bicycle: Bicycle = await this.bicycleRepository.findOne({
          where: { id: bicycleId },
          relations: ['locks'],
        });
        if (!bicycle) {
          const message: string = await this.i18n.t('bicycle.notFound', {
            lang,
          });
          throw new BadRequestException(message);
        }
        if (bicycle?.status !== Status.LOCKED) {
          const message: string = await this.i18n.t('bicycle.notUpdate', {
            lang,
          });
          throw new BadRequestException(message);
        }
        bicycle.locks = [lock];
        await this.bicycleRepository.save(bicycle);

        lock.bicycle = bicycle;
      }
      if (typeof isNewModel === 'boolean') {
        lock.isNewModel = isNewModel;
      }

      const saveLock = await this.lockRepository.save(lock);
      delete saveLock.bicycle?.locks;
      delete saveLock.password;
      const qrUrl = await this.genQRLockCode(saveLock);

      return {
        ...saveLock,
        qrCodeImage: qrUrl,
      };
    } catch (error) {
      console.log('🛑️ ~ Errors [update lock]', error);
      throw error;
    }
  }

  async remove(id: number, lang: string): Promise<boolean> {
    await this.findOne(id, lang);
    try {
      await this.lockRepository.delete(Number(id));

      return true;
    } catch (error) {
      console.log('🛑️ ~ Errors removeLock', error);
      throw error;
    }
  }

  // ======= func =============
  async findLockByCode(code: string): Promise<Lock> {
    return this.lockRepository
      .createQueryBuilder('lock')
      .leftJoinAndSelect('lock.bicycle', 'bicycle')
      .leftJoinAndSelect('lock.sim', 'sim')
      .andWhere('lock.code = :lockCode', { lockCode: code })
      .getOne();
  }

  async listLocationLockAndDistance(
    IMEI: string,
    query: DistanceLockStationDto,
    lang: string,
  ) {
    const lock = await getRepository(Lock).findOne({ where: { IMEI } });
    const isNewModel = lock.isNewModel;
    const { orderBy = OrderBy.DESC, sortBy = SortByLogPackage.ID } = query;

    const { page, limit, skip } = pageParams(query);

    let mapperLog;
    let logLocks;
    let total;
    // const station = lock.bicycle?.station;
    const station = await getRepository(Station).findOne({
      where: { id: Number(query.stationId) },
    });

    if (isNewModel) {
      [logLocks, total] = await getRepository(Log)
        .createQueryBuilder('log')
        .andWhere(`log.IMEI = :lIMEI`, { lIMEI: IMEI })
        .andWhere('log.protocol = :lProtocol', {
          lProtocol: ProtocolLock.POSITION,
        })
        .andWhere('log.isNewModel = :lIsNewModel', { lIsNewModel: true })
        .orderBy(`log.${sortBy}`, orderBy)
        .skip(skip)
        .take(limit)
        .getManyAndCount();

      mapperLog = logLocks
        .map((i) => {
          const data = i.log_message.data.data?.data;
          const lat = data?.lat;
          const long = data?.lon;
          if (!lat || !long) return;

          const lockLocation = parseLatLngLocation(lat, long);
          const distance = station
            ? getDistance(
                { lat: lockLocation.lat, long: lockLocation.long },
                {
                  lat: station.lat,
                  long: station.long,
                },
              )
            : null;

          return {
            id: i.id,
            created_at: i.created_at,
            updated_at: i.updated_at,
            lat: lat || null,
            long: long || null,
            distance,
          };
        })
        .filter((v) => v);
    }

    if (!isNewModel) {
      [logLocks, total] = await getRepository(Log)
        .createQueryBuilder('log')
        .andWhere(`log.log_message->>'IMEI' = :lIMEI`, { lIMEI: IMEI })
        .andWhere('log.protocol = :lProtocol', {
          lProtocol: ProtocolLock.LOCATION,
        })
        .andWhere(
          `log.log_message->'data'->'data'->>'status' != 'timing_report'`,
        )
        .andWhere('log.isNewModel = :lIsNewModel', { lIsNewModel: false })
        .orderBy(`log.${sortBy}`, orderBy)
        .skip(skip)
        .take(limit)
        .getManyAndCount();

      mapperLog = logLocks
        .map((i) => {
          const data = i.log_message.data.data?.gps;
          const lat = data?.latitude;
          const long = data?.longitude;
          if (!lat || !long) return;

          const lockLocation = parseLatLngLocation(lat, long);
          const distance = station
            ? getDistance(
                { lat: lockLocation.lat, long: lockLocation.long },
                {
                  lat: station.lat,
                  long: station.long,
                },
              )
            : null;

          return {
            id: i.id,
            created_at: i.created_at,
            updated_at: i.updated_at,
            lat: lat || null,
            long: long || null,
            distance,
          };
        })
        .filter((v) => v);
    }

    const lockDistance = [...mapperLog];
    const sortDistance = lockDistance.sort((a, b) => b?.distance - a?.distance);
    const maxDistance = sortDistance[0] || null;
    const minDistance = sortDistance?.length
      ? sortDistance[sortDistance.length - 1]
      : null;
    const listCoords = lockDistance.map((i) => {
      return parseLatLngLocation(i.lat, i.long);
    });
    const avgLocation = averageGeolocation(listCoords);
    const avgLocationLatLng = parseLatLngLocation(
      avgLocation.lat,
      avgLocation.long,
    );
    const distanceAvgWithStation = station
      ? getDistance(
          { lat: avgLocationLatLng.lat, long: avgLocationLatLng.long },
          { lat: station.lat, long: station.long },
        )
      : null;

    const dataMapper = {
      station: station || null,
      maxDistance,
      minDistance,
      distanceAvgWithStation,
      avgLocation: avgLocationLatLng || null,
      logPackage: mapperLog,
    };

    // data is a single object (not rows), so the List envelope stays manual
    return {
      data: dataMapper,
      page,
      pageSize: limit,
      total,
      totalPage: Math.ceil(total / limit),
    };
  }

  async getStationPosition(payload: { listIMEI: string[]; stationId: number }) {
    try {
      const locks = await Promise.all(
        payload.listIMEI.map(async (imei) => {
          return this.lockRepository.findOne({
            where: { IMEI: imei },
          });
        }),
      );
      const station = await getRepository(Station).findOne({
        where: { id: payload.stationId },
      });

      const mapperLockData = locks
        .map((lock) => {
          if (!lock.lat || !lock.long) return;
          const lat = lock?.lat;
          const long = lock?.long;

          const lockLocation = parseLatLngLocation(lat, long);
          const distance = getDistance(
            { lat: lockLocation.lat, long: lockLocation.long },
            {
              lat: station.lat,
              long: station.long,
            },
          );

          return {
            IMEI: lock.IMEI,
            lat: lockLocation.lat,
            long: lockLocation.long,
            distance,
          };
        })
        .filter((v) => v);

      const avgLocation = averageGeolocation(mapperLockData);
      const avgLocationLatLng = parseLatLngLocation(
        avgLocation.lat,
        avgLocation.long,
      );
      const distanceAvgWithStation = getDistance(
        { lat: avgLocationLatLng.lat, long: avgLocationLatLng.long },
        { lat: station.lat, long: station.long },
      );

      return {
        newLat: avgLocationLatLng.lat,
        newLong: avgLocationLatLng.long,
        distanceAvgWithStation,
        mapperLockData,
      };
    } catch (error) {
      console.log('🛑️ ~ Errors [getStationPosition]', error);
      throw error;
    }
  }

  async intervalLockPosition(payload: {
    listIMEI: string[];
    secondInterval: number;
  }) {
    try {
      let listSuccess = 0;
      let listFail = 0;
      for await (const imei of payload.listIMEI) {
        const rs = await this.lockCommandService.positionInterval(
          imei,
          payload.secondInterval,
        );
        if (rs.success) {
          listSuccess += 1;
        } else {
          listFail += 1;
        }
      }
      return {
        rsSucces: listSuccess,
        rsFail: listFail,
      };
    } catch (error) {
      console.log('🛑️ ~ Errors [intervalLockPosition]', error);
      throw error;
    }
  }

  // ============= API ==============
  // ======From lock server============
  /**
   * @TODO :Get lock message from IMEI
   * @link :http://huesmartbike.isys.vn:8081/
   * @OldModel
   */
  async createMessage({ IMEI, message }: CreateLockMessageDto): Promise<any> {
    const nLog = new Log();
    nLog.protocol = message?.protocol ?? '';
    nLog.log_message = {
      status: true,
      IMEI,
      data: message,
    };
    nLog.isNewModel = false;
    if (process.env.LOGGING_LOCK_MESSAGE === 'true') {
      this.logger.verbose(`[OldModel] LockMessage`, {
        IMEI,
        protocol: message?.protocol ?? '',
      });
    }
    await getRepository(Log).save(nLog);

    return {
      success: true,
    };
  }

  /**
   * @TODO :Get lock message from IMEI
   * @link :http://meet.vietsoftpro.com:8084/
   * @NewModel
   */
  async createMessageData(payload: CreateLockMessageDto): Promise<any> {
    // Create lock message from lock server
    const { IMEI, message } = payload;

    try {
      const nLog = new Log();
      nLog.IMEI = IMEI || null;
      nLog.protocol = message?.protocol ?? null;
      nLog.log_message = {
        IMEI,
        data: message,
      };
      nLog.isNewModel = true;

      await getRepository(Log).save(nLog);

      const locked = message?.data?.data?.locked;
      const voltage = message?.data?.data?.voltage;
      const gsmsignal = message?.data?.data?.gsmsignal;
      const lat = message?.data?.data?.lat;
      const long = message?.data?.data?.lon;
      let isQueue = false;
      let sendNoti = false;
      let saveTracking = false;

      const updateData: QueryDeepPartialEntity<Lock> = {};
      updateData.lastConnectedAt = dayjs().toDate();

      if (typeof voltage === 'number') {
        const battery = getBattery(voltage);
        updateData.battery = battery;
      }
      if (locked && typeof locked === 'string') {
        const isLocked = locked === 'locked' ? true : false;
        updateData.isLocked = isLocked;
      }
      if (gsmsignal) {
        updateData.gsmsignal = gsmsignal;
      }
      if (typeof lat === 'number' && typeof long === 'number') {
        if (Number(lat) > 0) {
          updateData.lastTurnOnGps = dayjs().toDate();
          updateData.lat = Number(lat);
          saveTracking = true;
        }
        if (Number(long) > 0) {
          updateData.lastTurnOnGps = dayjs().toDate();
          updateData.long = Number(long);
          saveTracking = true;
        }
      }

      switch (message?.protocol) {
        case ProtocolLock.HEARTBEAT:
          isQueue = true;
          updateData.lastHeartbeatSent = dayjs().toDate();

          break;
        case ProtocolLock.LOCK_STATUS:
          isQueue = true;
          updateData.lastLockStatusSent = dayjs().toDate();

          break;
        case ProtocolLock.POSITION:
          isQueue = true;
          updateData.lastPositionSent = dayjs().toDate();

          // emit queue sync lock near station
          this.client.emit('sync_bicycle_in_station', {
            IMEI: IMEI,
          });

          break;
        case ProtocolLock.LOCK:
          isQueue = true;
          updateData.lastLockedTime = dayjs().toDate();
          updateData.isLocked = true;
          sendNoti = true;

          break;
        case ProtocolLock.UNLOCK:
          isQueue = true;
          updateData.lastUnlockTime = dayjs().toDate();
          updateData.isLocked = false;
          sendNoti = true;

          break;

        case ProtocolLock.BEACON:
          updateData.lastBeaconSent = dayjs().toDate();

          break;
        default:
          console.log(
            `🚀️ ~ No protocol handle::: ${message?.protocol}, lockIMEI: ${IMEI}`,
          );
          break;
      }

      if (Object.keys(updateData).length) {
        // Task 3.5 — write-behind batching + emit throttle.
        // Emit-worthy packets (LOCK/UNLOCK always — they drive the rent
        // state machine; HEARTBEAT/LOCK_STATUS/POSITION at most once per
        // IMEI per 30s) flush this IMEI's pending buffer TOGETHER with
        // this packet in ONE UPDATE before emitting: the consumer
        // (TripService.applyTelemetryPacket) re-reads the lock row, so
        // the write must land first. All other packets merge into the
        // 2-second write-behind window instead of hitting the DB.
        const protocol = message?.protocol;
        const emitEligible =
          isQueue &&
          (protocol === ProtocolLock.LOCK ||
            protocol === ProtocolLock.UNLOCK ||
            this.syncEmitThrottlePassed(IMEI));

        if (emitEligible) {
          const merged = this.takePendingLockUpdate(IMEI);
          // this packet's fields win over anything buffered earlier
          Object.assign(merged, updateData);
          const affected = await this.flushLockUpdate(IMEI, merged);
          if (affected) {
            this.lastSyncEmitAt.set(IMEI, Date.now());
            this.client.emit('sync_status_user_rent', {
              IMEI: IMEI,
              sendNoti,
              saveTracking,
            });
          }
        } else {
          this.bufferLockUpdate(IMEI, updateData);
        }
      }

      // forward to local
      if (process.env.FORWARD_LOCAL_URL) {
        try {
          await this.httpService.axiosRef.post(
            `${process.env.FORWARD_LOCAL_URL}/lock/message-data`,
            payload,
          );
        } catch (error) {}
      }

      return {
        success: true,
      };
    } catch (error) {
      console.log('🛑️ ~ Errors [New model] message', error);
    }

    return {
      success: false,
    };
  }

  async manualUnlock(IMEI: string, lang: string) {
    try {
      const lock = await this.lockRepository.findOne({
        where: { IMEI },
        relations: ['bicycle'],
      });
      if (!lock) {
        const message: string = await this.i18n.t('lock.notFound', {
          lang,
        });
        throw new BadRequestException(message);
      }

      if (lock.isNewModel) {
        const unlockSuccess = await this.respUnlockLock(lock.IMEI);
        if (!unlockSuccess) {
          const message = await this.i18n.t('lock.cannotUnlock', {
            lang,
          });
          throw new BadRequestException(message);
        } else {
          return true;
        }
      }
    } catch (error) {
      if (error?.status === HttpStatus.BAD_REQUEST) {
        throw error;
      }

      throw new BadRequestException(error?.message ?? error);
    }
  }

  // ========lock package from database============
  /**
   * @NewModel
   */
  async respUnlockLock(IMEI: string): Promise<boolean> {
    let isUnlockSuccess = false;
    const unlockCommand = await this.lockCommandService.unlock(IMEI);
    if (!unlockCommand.success) {
      return isUnlockSuccess;
    }

    isUnlockSuccess = true;
    await promiseDelay2s();

    return isUnlockSuccess;
  }

  // ====== Queue/cron ===========
  /**
   * Task 1.6 — the follow-up reset moved from the in-memory JobRegister
   * cron to a one-shot BullMQ delayed job on QUEUE_TRIP_JOBS (dedupe via
   * stable jobId): it now survives restarts and multi-instance deploys.
   * The immediate fast-interval HTTP send below stays as-is.
   */
  async registerJobPositionIntervalScanQr(IMEI: string) {
    const systemConfig = await this.systemConfigService.findOne();
    const minute_position_interval_scan_qr =
      systemConfig.minute_position_interval_scan_qr ||
      SYSTEM_CONFIG.minute_position_interval_scan_qr;
    const second_position_interval_scan_qr =
      systemConfig.second_position_interval_scan_qr ||
      SYSTEM_CONFIG.second_position_interval_scan_qr;

    const respPositionInterval = await this.lockCommandService.positionInterval(
      IMEI,
      second_position_interval_scan_qr,
    );
    if (!respPositionInterval.success) return;

    // reset the interval back to the riding default after the configured
    // window (one-shot — no cron removal needed)
    await this.queueService
      .addJob(
        QUEUE_TRIP_JOBS,
        JOB_POSITION_INTERVAL_RESET,
        { imei: IMEI, seconds: SYSTEM_CONFIG.second_position_interval_reting },
        {
          delay: minute_position_interval_scan_qr * 60_000,
          jobId: `position-interval-scanqr-${IMEI}`,
          removeOnComplete: true,
          attempts: 3,
          backoff: { type: 'exponential', delay: 30_000 },
        },
      )
      .catch((error) =>
        this.logger.warn(
          `[registerJobPositionIntervalScanQr] queue reset job for IMEI ${IMEI} failed: ${error?.message}`,
        ),
      );

    return;
  }

  /**
   * Task 1.6 — the reset now travels as a BullMQ job enqueued
   * immediately (the processor sends positionInterval(imei, 180));
   * there is no cron left to remove since BullMQ delayed jobs are
   * one-shot.
   */
  async stopPositionIntervalScanQr(IMEI: string) {
    // tắt interval
    await this.queueService.addJob(
      QUEUE_TRIP_JOBS,
      JOB_POSITION_INTERVAL_RESET,
      { imei: IMEI, seconds: SYSTEM_CONFIG.second_position_interval_reting },
      {
        removeOnComplete: true,
        attempts: 3,
        backoff: { type: 'exponential', delay: 30_000 },
      },
    );
  }

  async registerJobPositionIntervalEndRent(IMEI: string) {
    const systemConfig = await this.systemConfigService.findOne();
    const minute_position_interval_endrent =
      systemConfig.minute_position_interval_endrent ||
      SYSTEM_CONFIG.minute_position_interval_endrent;
    const second_position_interval_endrent =
      systemConfig.second_position_interval_endrent ||
      SYSTEM_CONFIG.second_position_interval_endrent;

    const respPositionInterval = await this.lockCommandService.positionInterval(
      IMEI,
      second_position_interval_endrent,
    );
    if (!respPositionInterval.success) return;

    await this.queueService
      .addJob(
        QUEUE_TRIP_JOBS,
        JOB_POSITION_INTERVAL_RESET,
        { imei: IMEI, seconds: SYSTEM_CONFIG.second_position_interval_reting },
        {
          delay: minute_position_interval_endrent * 60_000,
          jobId: `position-interval-endrent-${IMEI}`,
          removeOnComplete: true,
          attempts: 3,
          backoff: { type: 'exponential', delay: 30_000 },
        },
      )
      .catch((error) =>
        this.logger.warn(
          `[registerJobPositionIntervalEndRent] queue reset job for IMEI ${IMEI} failed: ${error?.message}`,
        ),
      );

    return;
  }

  async stopPositionIntervalEndRent(IMEI: string) {
    // tắt interval
    await this.queueService.addJob(
      QUEUE_TRIP_JOBS,
      JOB_POSITION_INTERVAL_RESET,
      { imei: IMEI, seconds: SYSTEM_CONFIG.second_position_interval_reting },
      {
        removeOnComplete: true,
        attempts: 3,
        backoff: { type: 'exponential', delay: 30_000 },
      },
    );
  }

  async listAllPackageLock(IMEI: string, query: ListAllPackageLockDto) {
    const { protocol } = query;
    const { page, limit, skip } = pageParams(query);

    const [listPackage, total] = await getRepository(Log).findAndCount({
      where: { IMEI, ...(protocol ? { protocol } : {}) },
      order: {
        id: 'DESC',
      },
      take: limit,
      skip,
    });

    return toList([listPackage, total], page, limit);
  }

  async queueCheckLockOpenByRent(IMEI: string) {
    for (let i = 0; i < 5; i++) {
      await this.lockCommandService.status(IMEI);

      await promiseDelay2s();
    }
    return;
  }

  async queueCheckLockOpenByTemporary(IMEI: string) {
    await this.lockCommandService.unlock(IMEI);

    for (let i = 0; i < 5; i++) {
      await this.lockCommandService.status(IMEI);

      await promiseDelay2s();
      const lock = await this.lockRepository.findOne({ where: { IMEI } });
      if (!lock.isLocked) {
        break;
      }
    }
    return;
  }
}
