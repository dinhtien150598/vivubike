import File from '@modules/file/entities/file.entity';
import { FileService } from '@modules/file/file.service';
import Admin from '@modules/admin/entities/admin.entity';
import { KycType } from '@modules/kyc/kyc.constant';
import User from '@modules/user/entities/user.entity';
import { BadRequestException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { List } from '@common/utils/list-response';
import { OrderBy } from '@common/utils/order-by';
import { pageParams, toList } from '@common/utils/pagination';
import * as dayjs from 'dayjs';
import { trim } from 'lodash';
import { I18nService } from 'nestjs-i18n';
import { EntityManager, Repository, SelectQueryBuilder } from 'typeorm';
import { SocketGateway } from '@shared/socket/socket.gateway';
import { NotiType } from '../notification/notification.constant';
import { Gender } from '../user/user.constant';
import { CreateKycDto } from './dto/create-kyc.dto';
import { ListKycDto, SortByKyc } from './dto/list-kyc.dto';
import { UpdateKycStatusDto } from './dto/update-kyc-status.dto';
import Kyc from './entities/kyc.entity';
import { StatusKyc } from './kyc.constant';
import { ListKycUserDto } from './dto/list-kyc-user.dto';

@Injectable()
export class KycService {
  constructor(
    @InjectRepository(Kyc)
    private kycRepository: Repository<Kyc>,
    private readonly i18n: I18nService,
    private readonly fileService: FileService,
    private readonly socketGateway: SocketGateway,
  ) {}

  // ========= API ===========
  // USER:::
  async create(
    user: User,
    createKycDto: CreateKycDto,
    lang: string,
  ): Promise<Kyc> {
    const {
      countryCode,
      countryName,
      dateOfBirth,
      fullName,
      identificationCode,
      kycType,
      backPhotoId,
      frontPhotoId,
      address,
      gender,
    } = createKycDto;

    try {
      const trimFullName = trim(fullName);
      const trimIdentityCode = trim(identificationCode);

      if (!trimFullName) {
        const message: string = await this.i18n.t('user.fullName.notEmpty', {
          lang,
        });
        throw new BadRequestException(message);
      }

      const userKyc = await this.kycRepository.findOne({
        where: { userId: user.id },
        order: { id: 'DESC' },
      });
      // kyc đã được verify
      if (userKyc?.status === StatusKyc.VERIFIED) {
        const message: string = await this.i18n.t('kyc.verified', {
          lang,
        });
        throw new BadRequestException(message);
      }
      // kyc đang chờ verify
      if (userKyc?.status === StatusKyc.PENDING) {
        const message: string = await this.i18n.t('kyc.pending', { lang });
        throw new BadRequestException(message);
      }

      const existIdCode = await this.kycRepository.findOne({
        where: {
          identificationCode: trimIdentityCode,
          status: StatusKyc.VERIFIED,
        },
      });

      // // check user verified kyc
      // const existKyc: Kyc = await this.kycRepository.findOne({
      //   where: [
      //     {
      //       status: StatusKyc.VERIFIED,
      //       user: {
      //         id: user.id,
      //       },
      //     },
      //     {
      //       identificationCode: trimIdentityCode,
      //       status: StatusKyc.VERIFIED,
      //     },
      //   ],
      // });

      if (existIdCode) {
        const message: string = await this.i18n.t('kyc.identityCodeExisted', {
          lang,
        });
        throw new BadRequestException(message);
      }

      // if (existKyc?.status === StatusKyc.VERIFIED) {
      //   const message: string = await this.i18n.t('kyc.verified', {
      //     lang,
      //   });
      //   throw new BadRequestException(message);
      // }

      // cccd & bằng lái xe & thẻ sinh viên: Phải có đủ 2 mặt thẻ
      let frontPhoto: File;
      let backPhoto: File;
      if (
        kycType === KycType.IDENTIFY_CARD ||
        kycType === KycType.DRIVING_LICENSE ||
        kycType === KycType.STUDENT_CARD
      ) {
        if (!frontPhotoId || !backPhotoId) {
          const message: string = await this.i18n.t('kyc.notEmptyPhoto', {
            lang,
          });
          throw new BadRequestException(message);
        }

        frontPhoto = await this.fileService.findOne(frontPhotoId, lang);
        backPhoto = await this.fileService.findOne(backPhotoId, lang);
      } else {
        frontPhoto = await this.fileService.findOne(frontPhotoId, lang);
        backPhoto = backPhotoId
          ? await this.fileService.findOne(backPhotoId, lang)
          : null;
      }

      // const pendingKyc = await this.kycRepository.findOne({
      //   where: {
      //     status: StatusKyc.PENDING,
      //     user: {
      //       id: user.id,
      //     },
      //   },
      // });
      // if (pendingKyc) {
      //   const message: string = await this.i18n.t('kyc.pending', { lang });

      //   throw new BadRequestException(message);
      // }

      const nKyc: Kyc = new Kyc();
      nKyc.fullName = trimFullName;
      nKyc.dateOfBirth = dateOfBirth;
      nKyc.countryCode = countryCode;
      nKyc.countryName = countryName;
      nKyc.identificationCode = trimIdentityCode;
      nKyc.status = StatusKyc.PENDING;
      nKyc.kycType = kycType;
      nKyc.user = user;
      nKyc.address = address;
      nKyc.frontPhoto = frontPhoto;
      nKyc.backPhoto = backPhoto;
      nKyc.gender = gender ?? Gender.MALE;

      const saveKyc = await this.kycRepository.save(nKyc);
      // send socket
      this.socketGateway.emitUpdateNotiCount(NotiType.USER_KYC);

      return saveKyc;
    } catch (error) {
      console.log('🛑️ ~ Errors createKyc ', error);

      if (error?.status === HttpStatus.BAD_REQUEST) {
        throw error;
      } else {
        const message: string = await this.i18n.t('kyc.errorCreate', { lang });

        throw new BadRequestException(message);
      }
    }
  }

  // ADMIN:::
  async find(query: ListKycDto): Promise<List<Kyc>> {
    const {
      sortBy = SortByKyc.ID,
      orderBy = OrderBy.DESC,
      dateOfBirth,
      fullName,
      identificationCode,
      status,
      kycType,
      // gender,
    } = query;

    const { page, limit, skip } = pageParams(query);

    let queryBuilder: SelectQueryBuilder<Kyc> = this.kycRepository
      .createQueryBuilder('kyc')
      .leftJoinAndSelect('kyc.user', 'user')
      .leftJoinAndSelect('user.avatar', 'avatar')
      .leftJoinAndSelect('kyc.frontPhoto', 'frontPhoto')
      .leftJoinAndSelect('kyc.backPhoto', 'backPhoto');

    if (dateOfBirth) {
      queryBuilder = queryBuilder.andWhere('kyc.dateOfBirth = :dob', {
        dob: dateOfBirth,
      });
    }
    if (fullName) {
      const trimFullName = trim(fullName);
      queryBuilder = queryBuilder.andWhere('kyc.fullName LIKE :kFullName', {
        kFullName: `%${trimFullName}%`,
      });
    }
    if (identificationCode) {
      const trimICode = trim(identificationCode);
      queryBuilder = queryBuilder.andWhere(
        'kyc.identificationCode LIKE :kICode',
        {
          kICode: `%${trimICode}%`,
        },
      );
    }
    if (status) {
      queryBuilder = queryBuilder.andWhere('kyc.status = :kStatus', {
        kStatus: status,
      });
    }
    if (kycType) {
      queryBuilder = queryBuilder.andWhere('kyc.kycType = :kycType', {
        kycType,
      });
    }
    // if (gender) {
    //   queryBuilder = queryBuilder.andWhere('kyc.gender = :kGender', {
    //     kGender: gender,
    //   });
    // }

    const [data, total]: [Kyc[], number] = await queryBuilder
      .orderBy(`kyc.${sortBy}`, orderBy)
      .take(limit)
      .skip(skip)
      .getManyAndCount();

    return toList([data, total], page, limit);
  }

  async findOne(kycId: number, lang: string): Promise<Kyc> {
    const kyc: Kyc = await this.kycRepository
      .createQueryBuilder('kyc')
      .leftJoinAndSelect('kyc.user', 'user')
      .leftJoinAndSelect('user.avatar', 'avatar')
      .leftJoinAndSelect('kyc.frontPhoto', 'frontPhoto')
      .leftJoinAndSelect('kyc.backPhoto', 'backPhoto')
      .leftJoinAndSelect('kyc.updatedBy', 'updatedBy')
      .andWhere('kyc.id = :kId', { kId: kycId })
      .getOne();
    if (!kyc) {
      const message: string = await this.i18n.t('kyc.notFound', { lang });
      throw new BadRequestException(message);
    }

    return kyc;
  }

  async updateKycStatus(
    kycId: number,
    admin: Admin,
    { status }: UpdateKycStatusDto,
    lang: string,
  ): Promise<boolean> {
    const existKyc: Kyc = await this.kycRepository
      .createQueryBuilder('kyc')
      .leftJoinAndSelect('kyc.user', 'user')
      .leftJoinAndSelect('kyc.frontPhoto', 'frontPhoto')
      .leftJoinAndSelect('kyc.backPhoto', 'backPhoto')
      .leftJoinAndSelect('kyc.updatedBy', 'updatedBy')
      .where('kyc.id = :kId', { kId: kycId })
      .andWhere('user.deletedAt IS NULL')
      .getOne();

    if (!existKyc) {
      const message: string = await this.i18n.t('kyc.notFound', { lang });
      throw new BadRequestException(message);
    }

    const user: User = existKyc.user;

    return await this.kycRepository.manager
      .transaction(async (transactionManager: EntityManager) => {
        if (status === StatusKyc.VERIFIED) {
          await transactionManager.getRepository(Kyc).update(
            {
              id: kycId,
            },
            {
              status: status,
              isVerified: true,
              verifiedAt: dayjs().toDate(),
              updatedById: admin.id,
            },
          );

          await transactionManager.getRepository(User).update(
            {
              id: user.id,
            },
            {
              fullName: existKyc.fullName,
              address: existKyc.address,
              dateOfBirth: existKyc.dateOfBirth,
              gender: existKyc.gender,
              identificationCode: existKyc.identificationCode,
              isVerifyKyc: true,
            },
          );

          return true;
        }

        if (status === StatusKyc.CANCELLED) {
          await transactionManager.getRepository(Kyc).update(
            {
              id: kycId,
            },
            {
              status: status,
              isVerified: false,
              verifiedAt: null,
              updatedById: admin.id,
            },
          );

          await transactionManager.getRepository(User).update(
            {
              id: user.id,
            },
            {
              identificationCode: null,
              isVerifyKyc: false,
            },
          );

          return true;
        }
      })
      .catch((err) => {
        throw new BadRequestException(err);
      });
  }

  async remove(kycId: number, lang: string): Promise<boolean> {
    try {
      const kyc: Kyc = await this.kycRepository.findOne({
        where: { id: kycId },
      });

      if (!kyc) {
        const message: string = await this.i18n.t('kyc.notFound', { lang });
        throw new BadRequestException(message);
      }

      await this.kycRepository.delete(kycId);

      return true;
    } catch (error) {
      throw new BadRequestException(error);
    }
  }

  async listKycHistoryUser(userId: number, query: ListKycUserDto) {
    const { page, limit, skip } = pageParams(query);

    const [listKyc, total] = await this.kycRepository.findAndCount({
      where: { userId },
      take: limit,
      skip,
      order: { id: 'DESC' },
    });

    return toList([listKyc, total], page, limit);
  }
}
