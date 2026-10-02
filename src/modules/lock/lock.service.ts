import { getRepository } from '@common/utils/legacy-repository';
import { RABBITMQ_CLIENT } from '@shared/rabbitmq/rabbitmq.constants';
import { Status } from '@modules/bicycle/bicycle.constants';
import Bicycle from '@modules/bicycle/entities/bicycle.entity';
import { FileService } from '@modules/file/file.service';
import { FirebaseStorage } from '@shared/firebase/firebase-storage';
import Rent from '@modules/rent/entities/rent.entity';
import {
  RentStatus,
  StateRentTrace,
  StatusRentTrace,
} from '@modules/rent/rent.constant';
import Tracking from '@modules/tracking/entities/tracking.entity';
import { HttpService } from '@nestjs/axios';
import {
  BadRequestException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { InjectRepository } from '@nestjs/typeorm';
import {
  averageGeolocation,
  getBattery,
  getDistance,
  parseLatLngLocation,
  promiseDelay100ms,
  promiseDelay1s,
  promiseDelay200ms,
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
import {
  Brackets,
  EntityManager,
  In,
  Not,
  Repository,
  SelectQueryBuilder,
} from 'typeorm';
import { SYSTEM_CONFIG } from '@common/constants/system-config.constant';
import { getLockCommand } from '@common/utils/lock-command';
import SIM from '@modules/admin/sim/entities/sim.entity';
import Device from '../device/entities/device.entity';
import { JobRegisterService } from '../job-register/job-register.service';
import { Log } from '../logs/entities/log.entity';
import { NotificationService } from '../notification/notification.service';
import { RedisService } from '@shared/redis/redis.service';
import Station from '../station/entities/station.entity';
import { SystemConfigService } from '../system-config/system-config.service';
import { LogsService } from './../logs/logs.service';
import { CreateLockMessageDto } from './dto/create-lock-message.dto';
import { CreateLockDto } from './dto/create-lock.dto';
import {
  DistanceLockStationDto,
  SortByLogPackage,
} from './dto/distance-lock-station.dto';
import { ListLockDto, LockStatus, SortByLock } from './dto/list-lock.dto';
import {
  ListLockPackageStatusDto,
  SortByLockPackage,
} from './dto/list-package-status.dto';
import { QueueSyncLockNearStationDto } from './dto/queue-sync-lock-near-station.dto';
import { QueueUpdateStatusBicycleRentDto } from './dto/queue-update-status-bicycle-rent.dto';
import { UpdateLockDto } from './dto/update-lock.dto';
import Lock from './entities/lock.entity';
import { LockReport, ProtocolLock } from './lock.constant';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { ListAllPackageLockDto } from './dto/list-all-package-lock.dto';
import { RentTrace } from '../rent/entities/rent-trace.entity';
import User from '../user/entities/user.entity';

const { LOCK_QR_URL, UPLOAD_FOLDER } = process.env;

@Injectable()
export class LockService implements OnModuleInit {
  private readonly logger = new Logger(LockService.name);

  constructor(
    @InjectRepository(Lock)
    private lockRepository: Repository<Lock>,
    private readonly i18n: I18nService,
    private readonly notificationService: NotificationService,
    private readonly httpService: HttpService,
    private readonly logsService: LogsService,
    private readonly jobRegisterService: JobRegisterService,
    private readonly systemConfigService: SystemConfigService,
    @Inject(RABBITMQ_CLIENT)
    private client: ClientProxy,
    private readonly redisService: RedisService,
    private readonly fileService: FileService,
  ) {}

  // ==========init=========
  async onModuleInit() {
    this.initLockQrImage();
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
      if (this.fileService.driver === 'firebase') {
        // Firebase storage: upload the QR once; only regenerate when
        // the stored URL is not a Firebase object or the lock code
        // changed — keeps boot from re-uploading the whole fleet.
        const isCurrent =
          FirebaseStorage.isFirebaseUrl(lock.qrCodeImage) &&
          lock.qrCodeImage.includes(`/${lock.code}.png`);
        if (!isCurrent) {
          qrUrl = await this.uploadLockQrToFirebase(lock);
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

  /** Renders the lock QR as a PNG buffer and stores it on Firebase. */
  private async uploadLockQrToFirebase(lock: Lock): Promise<string> {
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
      const bicycle: Bicycle = await getRepository(Bicycle).findOne({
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
        const bicycle: Bicycle = await getRepository(Bicycle).findOne({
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
        await getRepository(Bicycle).save(bicycle);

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
        const rs = await getLockCommand({
          command: `/position-interval/${payload.secondInterval}`,
          IMEI: imei,
          httpService: this.httpService,
          method: 'post',
          isNewModel: true,
        });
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
        // update: lock
        const lockUpdated = await getRepository(Lock).update(
          {
            IMEI: IMEI,
          },
          updateData,
        );
        if (lockUpdated.affected && isQueue) {
          this.client.emit('sync_status_user_rent', {
            IMEI: IMEI,
            sendNoti,
            saveTracking,
          });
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

  // ==============
  async createTrackingRent(payload: {
    IMEI: string;
    lat: number;
    long: number;
    transactionManager: EntityManager;
  }) {
    const { IMEI, lat, long, transactionManager } = payload;
    const rent = await this.getRentByIMEI(IMEI);
    if (!rent) return;

    const tracking = new Tracking();
    tracking.lat = lat;
    tracking.long = long;
    tracking.rent = rent;

    await transactionManager.getRepository(Tracking).save(tracking);
  }

  async getRentByIMEI(IMEI: string) {
    const rent = await getRepository(Rent)
      .createQueryBuilder('rent')
      .leftJoinAndSelect('rent.bicycle', 'bicycle')
      .leftJoinAndSelect('bicycle.locks', 'locks')
      .andWhere('locks.IMEI = :lIMEI', { lIMEI: IMEI })
      .andWhere('rent.status IN (:...rStatus)', {
        rStatus: [
          RentStatus.ACTIVE,
          RentStatus.TEMPORARY,
          RentStatus.PENDING_RENT,
        ],
      })
      .select(['rent', 'bicycle', 'locks.id', 'locks.IMEI'])
      .orderBy('rent.id', 'DESC')
      .getOne();

    return rent;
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
    const unlockCommand = await getLockCommand({
      command: '/unlock',
      IMEI,
      httpService: this.httpService,
      method: 'post',
      isNewModel: true,
    });
    if (!unlockCommand.success) {
      return isUnlockSuccess;
    }

    isUnlockSuccess = true;
    await promiseDelay2s();

    return isUnlockSuccess;
  }

  // ====== Queue/cron ===========
  async registerJobPositionIntervalScanQr(IMEI: string) {
    const systemConfig = await this.systemConfigService.findOne();
    const minute_position_interval_scan_qr =
      systemConfig.minute_position_interval_scan_qr ||
      SYSTEM_CONFIG.minute_position_interval_scan_qr;
    const second_position_interval_scan_qr =
      systemConfig.second_position_interval_scan_qr ||
      SYSTEM_CONFIG.second_position_interval_scan_qr;
    const jobName = `position-interval-${IMEI}`;
    const existedJob = this.jobRegisterService.existedJob(jobName);
    if (existedJob) return;

    const respPositionInterval = await getLockCommand({
      command: `/position-interval/${second_position_interval_scan_qr}`,
      IMEI,
      httpService: this.httpService,
      method: 'post',
      isNewModel: true,
    });
    if (!respPositionInterval.success) return;
    const dateAfter = dayjs()
      .add(minute_position_interval_scan_qr, 'minute')
      .toDate();
    const getSecond = dayjs(dateAfter).second();
    const getMinute = dayjs(dateAfter).minute();
    const getHour = dayjs(dateAfter).hour();
    const cronTime = `${getSecond} ${getMinute} ${getHour} * * *`;
    this.jobRegisterService.createScheduledJob(
      jobName,
      cronTime,
      async () => await this.stopPositionIntervalScanQr(jobName, IMEI),
    );

    return;
  }

  async stopPositionIntervalScanQr(jobName: string, IMEI: string) {
    // tắt interval
    await getLockCommand({
      command: `/position-interval/${SYSTEM_CONFIG.second_position_interval_reting}`,
      IMEI: IMEI,
      httpService: this.httpService,
      method: 'post',
      isNewModel: true,
    });
    this.jobRegisterService.removeScheduledJob(jobName);
  }

  async registerJobPositionIntervalEndRent(IMEI: string) {
    const systemConfig = await this.systemConfigService.findOne();
    const minute_position_interval_endrent =
      systemConfig.minute_position_interval_endrent ||
      SYSTEM_CONFIG.minute_position_interval_endrent;
    const second_position_interval_endrent =
      systemConfig.second_position_interval_endrent ||
      SYSTEM_CONFIG.second_position_interval_endrent;
    const jobName = `position-interval-endrent-${IMEI}`;
    const existedJob = this.jobRegisterService.existedJob(jobName);
    if (existedJob) return;

    const respPositionInterval = await getLockCommand({
      command: `/position-interval/${second_position_interval_endrent}`,
      IMEI,
      httpService: this.httpService,
      method: 'post',
      isNewModel: true,
    });
    if (!respPositionInterval.success) return;

    const dateAfter = dayjs()
      .add(minute_position_interval_endrent, 'minute')
      .toDate();
    const getSecond = dayjs(dateAfter).second();
    const getMinute = dayjs(dateAfter).minute();
    const getHour = dayjs(dateAfter).hour();
    const cronTime = `${getSecond} ${getMinute} ${getHour} * * *`;
    this.jobRegisterService.createScheduledJob(
      jobName,
      cronTime,
      async () => await this.stopPositionIntervalEndRent(jobName, IMEI),
    );

    return;
  }

  async stopPositionIntervalEndRent(jobName: string, IMEI: string) {
    // tắt interval
    await getLockCommand({
      command: `/position-interval/${SYSTEM_CONFIG.second_position_interval_reting}`,
      IMEI: IMEI,
      httpService: this.httpService,
      method: 'post',
      isNewModel: true,
    });
    this.jobRegisterService.removeScheduledJob(jobName);
  }

  async scheduleWarningEndRent(
    userId: number,
    sheduleTime: string,
    rentId: number,
  ) {
    const jobName = `schedule_warning_end_rent-${userId}`;
    const existedJob = this.jobRegisterService.existedJob(jobName);
    if (existedJob) return;

    const scheduleDatetime = dayjs(sheduleTime).toDate();

    const getSecond = dayjs(scheduleDatetime).second();
    const getMinute = dayjs(scheduleDatetime).minute();
    const getHour = dayjs(scheduleDatetime).hour();
    const cronTime = `${getSecond} ${getMinute} ${getHour} * * *`;
    this.jobRegisterService.createScheduledJob(
      jobName,
      cronTime,
      async () =>
        await this.stopScheduleWarningEndRent(jobName, userId, rentId),
    );

    return;
  }

  async stopScheduleWarningEndRent(
    jobName: string,
    userId: number,
    rentId: number,
  ) {
    const rent = await getRepository(Rent).findOne({
      where: { id: rentId },
      relations: ['bicycle'],
    });
    if (
      rent.status === RentStatus.COMPLETED ||
      rent.status === RentStatus.CANCELLED ||
      rent.status === RentStatus.REFUND
    ) {
      this.jobRegisterService.removeScheduledJob(jobName);
      return;
    }

    const user = await getRepository(User).findOne({
      where: { id: userId },
      relations: ['devices'],
    });
    if (!user) return;

    if (user.devices?.length) {
      await this.notificationService.sendNotiToMultipleDevice({
        token: user.devices.map((i) => i.fcmToken),
        payloadData: {},
        title: 'Cảnh báo chuyến đi',
        body: `Cảnh báo chuyến đi xe: "${rent.bicycle.name}" sắp hết thời gian thuê vé, vui lòng kiểm tra lại thông tin chuyến đi. Nếu điểm không đủ, hãy nạp thêm điểm để tiếp tục sử dụng dịch vụ hoặc trả xe kịp thời để tránh nợ điểm. Xin cảm ơn!`,
      });
    }

    this.jobRegisterService.removeScheduledJob(jobName);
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

  // =======  QUEUE =======
  async setPositionIntervalRenting(IMEI: string) {
    const systemConfig = await this.systemConfigService.findOne();
    const second_position_interval_reting =
      systemConfig.second_position_interval_reting ||
      SYSTEM_CONFIG.second_position_interval_reting;

    const respPositionInterval = await getLockCommand({
      command: `/position-interval/${second_position_interval_reting}`,
      IMEI,
      httpService: this.httpService,
      method: 'post',
      isNewModel: true,
    });
    if (!respPositionInterval.success) return;
  }

  async setPositionIntervalLocked(IMEI: string) {
    const lock = await this.lockRepository.findOne({ where: { IMEI } });
    if (!lock) return;
    // position interval - 5
    const systemConfig = await this.systemConfigService.findOne();
    const second_position_interval_locked =
      systemConfig.second_position_interval_reting ||
      SYSTEM_CONFIG.second_position_interval_reting;
    if (lock.isNewModel) {
      const respPositionInterval = await getLockCommand({
        command: `/position-interval/${second_position_interval_locked}`,
        IMEI: lock.IMEI,
        httpService: this.httpService,
        method: 'post',
        isNewModel: true,
      });
      if (!respPositionInterval.success) return;
    }
    return;
  }

  async queueSyncStatusUserRent(
    IMEI: string,
    sendNoti?: boolean,
    saveTracking?: boolean,
  ) {
    try {
      // for new model
      const lock = await this.lockRepository.findOne({
        where: { IMEI },
        relations: ['bicycle'],
      });
      if (!lock.bicycle) return;

      const nRentTrace = new RentTrace();
      nRentTrace.start_time = dayjs().toDate();
      nRentTrace.IMEI = IMEI;

      // check rent
      const [bicycle, rent] = await Promise.all([
        getRepository(Bicycle).findOne({
          where: { id: lock.bicycle.id },
        }),
        getRepository(Rent).findOne({
          where: {
            bicycleId: lock.bicycle.id,
            status: In([
              RentStatus.ACTIVE,
              RentStatus.TEMPORARY,
              RentStatus.PENDING_RENT,
              RentStatus.PENDING_RETURN,
            ]),
          },
          relations: ['user', 'user.devices'],
          order: { id: 'DESC' },
        }),
      ]);
      if (bicycle) {
        nRentTrace.bicycle_id = bicycle.id;
        nRentTrace.lock_id = lock.id;
        nRentTrace.lat_lock = lock.lat;
        nRentTrace.long_lock = lock.long;
        nRentTrace.status = StatusRentTrace.SUCCESS;

        // xe chua thue
        if (
          bicycle.status === Status.LOCKED ||
          bicycle.status === Status.UNLOCKED
        ) {
          await getRepository(Bicycle).update(
            { id: bicycle.id },
            {
              status: lock.isLocked ? Status.LOCKED : Status.UNLOCKED,
            },
          );

          if (sendNoti) {
            nRentTrace.state = StateRentTrace.PACKAGE_LOCK;
            if (!lock.isLocked) {
              // gui mail canh bao
              nRentTrace.message = 'Khoá xe đã mở, chưa có người thuê';
            } else {
              nRentTrace.message = 'Khoá xe đã đóng, chưa có người thuê';
            }
            await getRepository(RentTrace).save(nRentTrace);
          }
        } else {
          // xe dang duoc thue
          await getRepository(Bicycle).update(
            { id: bicycle.id },
            {
              status: lock.isLocked ? Status.TEMPORARY : Status.RENTAL,
            },
          );
        }
      }

      // Xe đang thuê
      if (rent) {
        const userDevice = rent.user.devices;

        if (saveTracking) {
          const tracking = new Tracking();
          tracking.lat = lock.lat;
          tracking.long = lock.long;
          tracking.rent = rent;
          await getRepository(Tracking).save(tracking);
        }

        // Mở khoá thành công
        if (!rent.unlocked_at && !lock.isLocked) {
          // Cập nhật mở khoá thuê
          await getRepository(Rent).update(
            {
              id: rent.id,
            },
            {
              status: RentStatus.ACTIVE,
              unlock_success: true,
              unlocked_at: lock.lastUnlockTime,
            },
          );

          // send noti: mo khoa thanh cong
          if (userDevice.length) {
            const title = `Thông báo trạng thái khóa xe`;
            const content = `Khóa xe: ${bicycle.name} đã mở. Bạn có thể hủy chuyến đi trong vòng 3 phút nếu khóa xe chưa mở.`;

            await this.notificationService.sendNoticeToUser({
              content,
              title,
              tokens: userDevice.map((i) => i.fcmToken),
              user: rent.user,
            });
          }

          nRentTrace.state = StateRentTrace.START_RENT;
          nRentTrace.message = 'Mở khoá thuê xe thành công + gửi thông báo';
          nRentTrace.rent_id = rent.id;
          nRentTrace.user_id = rent.user.id;
          nRentTrace.is_unlocked = true;
          await getRepository(RentTrace).save(nRentTrace);

          return;
        }

        // Khoá mở (xe khoá tạm)
        if (!lock.isLocked) {
          await getRepository(Rent).update(
            {
              id: rent.id,
            },
            {
              status: RentStatus.ACTIVE,
            },
          );

          if (sendNoti) {
            const title = `Thông báo trạng thái khóa xe`;
            const content = `Khóa xe: ${bicycle.name} đã mở. Nếu khóa không mở, vui lòng báo cáo cho bộ phận hỗ trợ xe.`;

            await this.notificationService.sendNoticeToUser({
              content,
              title,
              tokens: userDevice.map((i) => i.fcmToken),
              user: rent.user,
            });

            nRentTrace.state = StateRentTrace.UNLOCK_TEMP;
            nRentTrace.message = 'Mở khoá tạm thành công + gửi thông báo';
            nRentTrace.rent_id = rent.id;
            nRentTrace.user_id = rent.user.id;
            nRentTrace.is_unlocked = true;

            await getRepository(RentTrace).save(nRentTrace);
          }

          return;
        }

        // Khoá đóng
        if (lock.isLocked) {
          await getRepository(Rent).update(
            {
              id: rent.id,
            },
            {
              status: RentStatus.TEMPORARY,
            },
          );

          if (sendNoti) {
            const title = `Thông báo trạng thái khóa xe`;
            const content = `Khóa xe: ${bicycle.name} đã đóng. Vui lòng kiểm tra khóa, nếu khóa chưa đóng bạn có thể báo cáo cho bộ phận hỗ trợ xe.`;

            await this.notificationService.sendNoticeToUser({
              content,
              title,
              tokens: userDevice.map((i) => i.fcmToken),
              user: rent.user,
            });

            nRentTrace.state = StateRentTrace.TEMPORARY;
            nRentTrace.message = 'Đóng khoá tạm thành công + gửi thông báo';
            nRentTrace.rent_id = rent.id;
            nRentTrace.user_id = rent.user.id;

            await getRepository(RentTrace).save(nRentTrace);
          }

          return;
        }
      }

      return;
    } catch (error) {
      console.log('🛑️ ~ Errors [queueSyncStatusUserRent]', error);
    }
  }

  async queueSyncStatusMessageLock(payload: CreateLockMessageDto) {
    try {
      // for new model
      const { IMEI, message } = payload;
      const lock = await this.lockRepository.findOne({
        where: { IMEI: payload.IMEI },
      });
      if (!lock) {
        console.log('🚀️ ~ [queue] lock not found:', IMEI);
        return;
      }
      if (lock.isNewModel) {
        const protocol = message.protocol;
        const data = message?.data?.data;
        const { locked, voltage, gsmsignal } = data;
        let isLocked = locked === 'locked' ? true : false;
        switch (protocol) {
          case ProtocolLock.HEARTBEAT:
            const battery = getBattery(voltage);
            const gsmsignalData = Number(gsmsignal) || lock.gsmsignal;
            lock.battery = battery;
            lock.isLocked = isLocked;
            lock.gsmsignal = gsmsignalData;
            lock.lastConnectedAt = dayjs().toDate();
            await this.lockRepository.save(lock);

            if (lock.bicycleId) {
              const payloadQueue: QueueUpdateStatusBicycleRentDto = {
                isLocked,
                bicycleId: lock.bicycleId,
              };
              this.client.emit(
                'queue_update_status_bicycle_rent',
                payloadQueue,
              );
            }
            break;
          case ProtocolLock.LOCK_STATUS:
            if (
              typeof voltage !== 'undefined' &&
              typeof locked !== 'undefined'
            ) {
              isLocked = locked === 'locked' ? true : false;
              lock.lastConnectedAt = dayjs().toDate();
              lock.isLocked = isLocked;
              lock.gsmsignal = gsmsignal;

              await this.lockRepository.save(lock);
              if (lock.bicycleId) {
                const payloadQueue = {
                  isLocked,
                  bicycleId: lock.bicycleId,
                };
                this.client.emit(
                  'queue_update_status_bicycle_rent',
                  payloadQueue,
                );
              }
            } else {
              lock.lastConnectedAt = dayjs().toDate();
              await this.lockRepository.save(lock);
            }
            break;
          case ProtocolLock.SIGNIN:
            if (voltage) {
              const battery = getBattery(voltage);
              lock.lastConnectedAt = dayjs().toDate();
              lock.lastSignin = dayjs().toDate();
              lock.battery = battery;
              await this.lockRepository.save(lock);
            } else {
              lock.lastConnectedAt = dayjs().toDate();
              lock.lastSignin = dayjs().toDate();
              await this.lockRepository.save(lock);
            }
            break;
          case ProtocolLock.UNLOCK:
            lock.lastConnectedAt = dayjs().toDate();
            lock.lastUnlockTime = dayjs().toDate();
            lock.isLocked = false;
            await this.lockRepository.save(lock);
            if (lock.bicycleId) {
              const payloadQueue: QueueUpdateStatusBicycleRentDto = {
                isLocked: false,
                sendNoti: true,
                bicycleId: lock.bicycleId,
              };
              this.client.emit(
                'queue_update_status_bicycle_rent',
                payloadQueue,
              );
            }
            this.logger.log(
              `Emit [position_interval_renting] IMEI: [${lock.IMEI || ''}]`,
            );
            this.client.emit('position_interval_renting', {
              IMEI: lock.IMEI || '',
            });
            break;
          case ProtocolLock.LOCK:
            lock.lastConnectedAt = dayjs().toDate();
            lock.lastLockedTime = dayjs().toDate();
            lock.isLocked = true;
            await this.lockRepository.save(lock);
            if (lock.bicycleId) {
              const payloadQueue: QueueUpdateStatusBicycleRentDto = {
                isLocked: true,
                sendNoti: true,
                bicycleId: lock.bicycleId,
              };
              this.client.emit(
                'queue_update_status_bicycle_rent',
                payloadQueue,
              );
            }
            break;
          case ProtocolLock.POSITION:
            const { lat, lon } = data;
            if (lat && lon) {
              lock.lastConnectedAt = dayjs().toDate();
              lock.lastTurnOnGps = dayjs().toDate();
              lock.attempTurnOnGps = 0;
              lock.lat = lat || lock.lat;
              lock.long = lon || lock.long;
              await this.lockRepository.save(lock);
              // update station
              const payloadQueue: QueueSyncLockNearStationDto = {
                lock,
              };
              this.client.emit('queue_sync_lock_near_station', payloadQueue);
            } else {
              lock.lastConnectedAt = dayjs().toDate();
              await this.lockRepository.save(lock);
            }
            break;
          default:
            console.log(`🚀️ ~ [${IMEI}] no protocol handle: ${protocol}`);
            break;
        }
      }

      return;
    } catch (error) {
      console.log('🛑️ ~ Errors [queueSyncStatusMessageLock]', error);
    }
  }

  async queueUpdateStatusBicycleRent(payload: QueueUpdateStatusBicycleRentDto) {
    try {
      const { bicycleId, isLocked, sendNoti, lat, long } = payload;
      const [bicycle, rent] = await Promise.all([
        getRepository(Bicycle).findOne({ where: { id: bicycleId } }),
        getRepository(Rent)
          .createQueryBuilder('rent')
          .where('rent.status != :rStatus1', { rStatus1: RentStatus.CANCELLED })
          .andWhere('rent.status != :rStatus2', {
            rStatus2: RentStatus.COMPLETED,
          })
          .andWhere('rent.bicycleId = :bId', { bId: bicycleId })
          .getOne(),
      ]);

      if (bicycle) {
        if (
          typeof isLocked === 'boolean' &&
          (bicycle.status === Status.TEMPORARY ||
            bicycle.status === Status.RENTAL ||
            bicycle.status === Status.PENDING_RENT)
        ) {
          const processQueue = [];
          bicycle.status = isLocked ? Status.TEMPORARY : Status.RENTAL;
          if (rent) {
            rent.status = isLocked ? RentStatus.TEMPORARY : RentStatus.ACTIVE;
            processQueue.push(getRepository(Rent).save(rent));
            if (lat && long) {
              const tracking = new Tracking();
              tracking.lat = lat;
              tracking.long = long;
              tracking.rent = rent;
              processQueue.push(getRepository(Tracking).save(tracking));
            }

            if (sendNoti) {
              // send ntoi
              const userDevice = await getRepository(Device).find({
                where: { userId: rent.userId },
                relations: ['user'],
              });
              if (userDevice.length) {
                const tokens = userDevice.map((i) => i.fcmToken);
                const title = `Thông báo trạng thái khóa xe`;
                const content = isLocked
                  ? `Khóa xe: ${bicycle.name} đã đóng. Vui lòng kiểm tra khóa, nếu khóa chưa đóng bạn có thể báo cáo cho bộ phận hỗ trợ xe.`
                  : !isLocked && rent.status === RentStatus.TEMPORARY
                    ? `Khóa xe: ${bicycle.name} đã mở. Nếu khóa không mở, vui lòng báo cáo cho bộ phận hỗ trợ xe.`
                    : `Khóa xe: ${bicycle.name} đã mở. Bạn có thể hủy chuyến đi trong vòng 3 phút nếu khóa xe chưa mở.`;
                const user = userDevice[0].user;
                processQueue.push(
                  this.notificationService.sendNoticeToUser({
                    content,
                    title,
                    tokens,
                    user,
                  }),
                );
              }
            }
          }
          processQueue.push(getRepository(Bicycle).save(bicycle));
          await Promise.all(processQueue);
          return;
        }
        if (typeof isLocked === 'boolean') {
          bicycle.status = isLocked ? Status.LOCKED : Status.UNLOCKED;
          await getRepository(Bicycle).save(bicycle);
          return;
        }
      }
      return;
    } catch (error) {
      console.log('🛑️ ~ Errors [queueUpdateStatusBicycleRent]', error);
    }
  }

  async queueSyncLockNearStation(payload: QueueSyncLockNearStationDto) {
    try {
      const lock = payload.lock;
      const bicycleId = payload.lock.bicycleId;
      if (bicycleId) {
        const [bicycle, rent] = await Promise.all([
          getRepository(Bicycle).findOne({ where: { id: bicycleId } }),
          getRepository(Rent)
            .createQueryBuilder('rent')
            .where('rent.status != :rStatus1', {
              rStatus1: RentStatus.CANCELLED,
            })
            .andWhere('rent.status != :rStatus2', {
              rStatus2: RentStatus.COMPLETED,
            })
            .andWhere('rent.bicycleId = :bId', { bId: bicycleId })
            .getOne(),
        ]);
        if (rent) {
          const tracking = new Tracking();
          tracking.lat = lock.lat;
          tracking.long = lock.long;
          tracking.rent = rent;
          await getRepository(Tracking).save(tracking);
        }

        if (bicycle.status === Status.LOCKED) {
          // đồng bộ trạm
          const stationRedis =
            await this.redisService.getValue('list_station_data');
          if (!stationRedis) return;
          const stationData = JSON.parse(stationRedis) as {
            id: number;
            lat: number;
            long: number;
          }[];
          const distanceStation = stationData
            .map((i) => {
              const distance = getDistance(
                { lat: lock.lat, long: lock.long },
                { lat: i.lat, long: i.long },
              );

              return {
                id: i.id,
                distance,
              };
            })
            .filter((v) => v)
            .sort((a, b) => a.distance - b.distance);
          const nearest = distanceStation[0];
          // cập nhật lại trạm nếu xe nằm trong trạm đó
          if (nearest.distance <= 20) {
            bicycle.stationId = nearest.id;
            await getRepository(Bicycle).save(bicycle);
          }
        }
      }
    } catch (error) {
      console.log('🛑️ ~ Errors [queueSyncLockNearStation]', error);
    }
  }

  async queueCheckLockOpenByRent(IMEI: string) {
    for (let i = 0; i < 5; i++) {
      await getLockCommand({
        command: '/status',
        IMEI: IMEI,
        httpService: this.httpService,
        method: 'post',
        isNewModel: true,
      });

      await promiseDelay2s();
    }
    return;
  }

  async queueCheckLockOpenByTemporary(IMEI: string) {
    await getLockCommand({
      command: '/unlock',
      IMEI: IMEI,
      httpService: this.httpService,
      method: 'post',
      isNewModel: true,
    });

    for (let i = 0; i < 5; i++) {
      await getLockCommand({
        command: '/status',
        IMEI: IMEI,
        httpService: this.httpService,
        method: 'post',
        isNewModel: true,
      });

      await promiseDelay2s();
      const lock = await this.lockRepository.findOne({ where: { IMEI } });
      if (!lock.isLocked) {
        break;
      }
    }
    return;
  }
}
