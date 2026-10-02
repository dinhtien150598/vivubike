import { getRepository } from '@common/utils/legacy-repository';
import { RegisterDto } from '@modules/auth/dto/register.dto';
import Admin from '@modules/admin/entities/admin.entity';
import Bill from '@modules/bill/entities/bill.entity';
import { FileDto } from '@modules/file/dto/file.dto';
import File from '@modules/file/entities/file.entity';
import { FileService } from '@modules/file/file.service';
import Kyc from '@modules/kyc/entities/kyc.entity';
import {
  BadRequestException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectEntityManager, InjectRepository } from '@nestjs/typeorm';
import { List } from '@common/utils/list-response';
import { OrderBy } from '@common/utils/order-by';
import { pageParams, toList } from '@common/utils/pagination';
import * as bcrypt from 'bcrypt';
import * as dayjs from 'dayjs';
import { toLower, toUpper, trim } from 'lodash';
import { I18nService } from 'nestjs-i18n';
import {
  Brackets,
  EntityManager,
  Repository,
  SelectQueryBuilder,
  UpdateResult,
} from 'typeorm';
import { v4 as uuid } from 'uuid';
import { checkPhoneNumber } from '@common/utils/regex';
import { BillAction, BillType, TransactionType } from '../bill/bill.constant';
import Countries from '../countries/entities/countries.entity';
import Organization from '../organization/entities/organization.entity';
import Rent from '../rent/entities/rent.entity';
import { RentStatus } from '../rent/rent.constant';
import { StatusKyc } from './../kyc/kyc.constant';
import { ChangePasswordDto } from './dto/change-password.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { ListUserDto, SortByUser } from './dto/list-user.dto';
import { SharePointDto } from './dto/share-point.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import User from './entities/user.entity';
import { AdminDepositUserPointDto } from './dto/admin-deposit-user-point.dto';
import { Status } from './user.constant';
import { AdminToggleUserStatusDto } from './dto/admin-toggle-user-status.dto';
import { WalletService, WalletSnapshot } from './wallet.service';

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    private readonly i18n: I18nService,
    private readonly fileService: FileService,
    @InjectEntityManager()
    private entityManager: EntityManager,
    private readonly walletService: WalletService,
  ) {}

  hashPassword(password: string): string {
    // bcrypt cost 12 — replaces the unsalted fast HMAC-SHA256 scheme.
    // Fresh-DB policy: pre-existing HMAC rows are not supported.
    return bcrypt.hashSync(password, 12);
  }

  async createBySignUp(registerDto: RegisterDto, lang: string): Promise<User> {
    const {
      password,
      fullName,
      dateOfBirth,
      gender,
      organizationId,
      countryId,
    } = registerDto;

    const phone: string = registerDto.phone.replace('+', '');

    const findUserByPhone: User = await this.userRepository.findOne({
      where: { phone },
    });
    if (findUserByPhone) {
      const message: string = await this.i18n.t('user.phone.existed', { lang });

      throw new UnauthorizedException(message);
    }

    const hashPassword: string = this.hashPassword(password);
    const nUser: User = new User();
    nUser.username = phone;
    nUser.phone = phone;
    nUser.password = hashPassword;
    nUser.fullName = trim(fullName);
    nUser.dateOfBirth = dateOfBirth;
    nUser.gender = gender;
    nUser.referralCode = uuid().substr(30, 36);

    if (organizationId) {
      const organization = await getRepository(Organization).findOne({
        where: { id: organizationId },
      });
      if (!organization) {
        const message: string = await this.i18n.t('organization.notFound', {
          lang,
        });

        throw new BadRequestException(message);
      }

      nUser.organizations = [organization];
    }

    if (countryId) {
      const country = await getRepository(Countries).findOne({
        where: { id: countryId },
      });
      if (!country) {
        const message: string = await this.i18n.t('country.notFound', {
          lang,
        });

        throw new BadRequestException(message);
      }

      nUser.country = country;
    } else {
      const country = await getRepository(Countries).findOne({
        where: { code: 'VN' },
      });
      nUser.country = country;
    }

    const saved = await this.userRepository.save(nUser);
    // save() returns the same instance with the (hashed) password still
    // set in memory — never leak it through the response.
    delete saved.password;
    return saved;
  }

  async createUser(
    admin: Admin,
    payload: CreateUserDto,
    lang: string,
  ): Promise<User> {
    const {
      dateOfBirth,
      fullName,
      gender,
      organizationId,
      password,
      phone,
      status,
      address,
      identificationCode,
      countryId,
    } = payload;

    try {
      const nPhone: string = phone.replace('+', '');
      const trimPhone = trim(nPhone);
      const isPhoneNumber: boolean = checkPhoneNumber(trimPhone);
      if (!isPhoneNumber) {
        const message: string = await this.i18n.t('user.phone.invalid', {
          lang,
        });

        throw new BadRequestException(message);
      }

      const existPhone = await this.userRepository.findOne({
        where: { phone: trimPhone },
      });
      if (existPhone) {
        const message: string = await this.i18n.t('user.existUsernameOrPhone', {
          lang,
        });

        throw new BadRequestException(message);
      }

      const nUser: User = new User();
      nUser.phone = trimPhone;
      nUser.gender = gender;
      nUser.fullName = trim(fullName);
      nUser.password = this.hashPassword(password);
      nUser.referralCode = toUpper(uuid().substr(30, 36));
      nUser.dateOfBirth =
        dateOfBirth && dayjs(dateOfBirth).isValid() ? dateOfBirth : null;
      nUser.username = trimPhone;
      nUser.status = status;
      nUser.address = address;
      nUser.identificationCode = identificationCode
        ? trim(identificationCode)
        : null;

      if (organizationId) {
        const organization = await getRepository(Organization).findOne({
          where: { id: organizationId },
        });
        if (!organization) {
          const message: string = await this.i18n.t('organization.notFound', {
            lang,
          });

          throw new BadRequestException(message);
        }

        nUser.organizations = [organization];
      }

      if (countryId) {
        const country = await getRepository(Countries).findOne({
          where: { id: countryId },
        });
        if (!country) {
          const message: string = await this.i18n.t('country.notFound', {
            lang,
          });

          throw new BadRequestException(message);
        }

        nUser.country = country;
      }

      nUser.createdById = admin.id;

      const saved = await this.userRepository.save(nUser);
      // save() returns the same instance with the (hashed) password
      // still set in memory — never leak it through the response.
      delete saved.password;
      return saved;
    } catch (error) {
      if (error?.status === HttpStatus.BAD_REQUEST) {
        throw error;
      } else {
        const message: string = await this.i18n.t('user.errorCreate', {
          lang,
        });

        throw new BadRequestException(message);
      }
    }
  }

  async comparePassword(id: number, password: string): Promise<boolean> {
    // Alias + qualified addSelect: `password` is select:false, and an
    // unaliased addSelect('password') silently drops the column on
    // TypeORM 0.3 (login would always fail with "Password is incorrect").
    const user: User = await getRepository(User)
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('user.id = :id', { id })
      .getOne();

    if (!user?.password) return false;
    return bcrypt.compareSync(password, user.password);
  }

  /**
   * @TODO :tìm kiếm người dùng(KH)
   * @param query
   * @returns
   */
  async find(query: ListUserDto): Promise<List<User>> {
    const {
      sortBy = SortByUser.ID,
      orderBy = OrderBy.DESC,
      search,
      status,
      gender,
      statusKyc,
      fromDate,
      toDate,
      organizationId,
      phone,
      fullName,
      identityNumber,
      referralCode,
    } = query;

    const { page, limit, skip } = pageParams(query);

    let queryBuilder: SelectQueryBuilder<User> = this.userRepository
      .createQueryBuilder('user')
      .withDeleted()
      .leftJoinAndSelect('user.kyc', 'kyc')
      .leftJoinAndSelect('user.avatar', 'avatar')
      .leftJoinAndSelect('user.organizations', 'organizations')
      .leftJoinAndSelect('user.country', 'country');

    const trimSearch = trim(search);
    if (trimSearch) {
      const lowerSearch = toLower(trimSearch);
      queryBuilder.andWhere(
        new Brackets((qb) => {
          qb.where(
            'LOWER(user.phone) LIKE :uSearch OR LOWER(user.fullName) LIKE :uSearch OR LOWER(user.identificationCode) LIKE :uSearch',
            { uSearch: `%${lowerSearch}%` },
          );
        }),
      );
    }
    if (status) {
      queryBuilder = queryBuilder.andWhere('user.status = :uStatus', {
        uStatus: status,
      });
    }
    if (gender) {
      queryBuilder = queryBuilder.andWhere('user.gender = :uGender', {
        uGender: gender,
      });
    }
    if (statusKyc) {
      queryBuilder = queryBuilder.andWhere('kyc.status = :kStatus', {
        kStatus: statusKyc,
      });
    }
    if (fromDate && toDate) {
      const from = dayjs(fromDate).startOf('day').format('YYYY-MM-DD HH:mm:ss');
      const to = dayjs(toDate).endOf('day').format('YYYY-MM-DD HH:mm:ss');

      queryBuilder = queryBuilder.andWhere(
        'user.createdAt >= :fDate AND user.createdAt <= :tDate',
        {
          fDate: from,
          tDate: to,
        },
      );
    }
    if (organizationId) {
      queryBuilder = queryBuilder.andWhere('organizations.id = :oId', {
        oId: Number(organizationId),
      });
    }

    const [users, total]: [User[], number] = await queryBuilder
      .take(limit)
      .skip(skip)
      .orderBy('user.id', 'DESC')
      .addOrderBy('kyc.id', 'DESC')
      .getManyAndCount();

    return toList([users, total], page, limit);
  }

  async adminFindOne(userId: number, lang: string): Promise<User> {
    const user: User = await this.userRepository
      .createQueryBuilder('user')
      .withDeleted()
      .leftJoinAndSelect('user.kyc', 'kyc')
      .leftJoinAndSelect('kyc.frontPhoto', 'frontPhoto')
      .leftJoinAndSelect('kyc.backPhoto', 'backPhoto')
      .leftJoinAndSelect('user.avatar', 'avatar')
      .leftJoinAndSelect('user.country', 'country')
      .where('user.id = :uId', { uId: userId })
      .getOne();

    if (!user) {
      throw new BadRequestException('Không tìm thấy người dùng');
    }

    return user;
  }

  async findOne(id: number, lang: string): Promise<User> {
    const user: User = await this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.kyc', 'kyc')
      .leftJoinAndSelect('kyc.frontPhoto', 'frontPhoto')
      .leftJoinAndSelect('kyc.backPhoto', 'backPhoto')
      .leftJoinAndSelect('user.avatar', 'avatar')
      .leftJoinAndSelect('user.country', 'country')
      .where('user.id = :uId', { uId: id })
      .getOne();

    if (!user) {
      const message: string = await this.i18n.t('user.notFound', { lang });
      throw new BadRequestException(message);
    }

    const kyc: Kyc[] = user.kyc.sort((a, b) => b.id - a.id);
    user.kyc = kyc.length > 0 ? [kyc[0]] : [];

    return user;
  }

  async findById(id: number): Promise<User> {
    const user = await this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.country', 'country')
      .where('user.id = :uId', { uId: id })
      .getOne();

    return user;
  }

  async findByPhone(phone: string, lang: string): Promise<User> {
    const nPhone: string = phone.replace('+', '');

    const user: User = await this.userRepository.findOne({
      where: { phone: nPhone },
      relations: ['kyc'],
    });
    if (!user) {
      const message: string = await this.i18n.t('user.notFound', { lang });
      throw new BadRequestException(message);
    }

    const kyc: Kyc[] = user.kyc.sort((a, b) => b?.id - a?.id);
    user.kyc = kyc.length > 0 ? [kyc[0]] : [];

    return user;
  }

  async findByUsername(username: string, lang: string): Promise<User> {
    const user: User = await this.userRepository.findOne({
      where: { username },
    });

    if (!user) {
      const message: string = await this.i18n.t('user.notFound', { lang });

      throw new BadRequestException(message);
    }

    return user;
  }

  async findByCondition(condition: Partial<User>): Promise<User> {
    return await this.userRepository.findOne({ where: condition });
  }

  async updateTimeLogin(id: number): Promise<UpdateResult> {
    return await this.userRepository.update(
      { id },
      {
        lastLogin: dayjs().toDate(),
      },
    );
  }

  async update(
    admin: Admin,
    id: number,
    updateUserDto: UpdateUserDto,
    lang: string,
  ): Promise<User> {
    const {
      fullName,
      dateOfBirth,
      gender,
      status,
      email,
      password,
      organizationId,
      countryId,
    } = updateUserDto;

    return await this.userRepository.manager
      .transaction(async (transactionManager: EntityManager) => {
        const user = await this.userRepository.findOne({
          where: { id },
          relations: ['organizations'],
        });
        if (!user) {
          const message: string = await this.i18n.t('user.notFound', { lang });
          throw new BadRequestException(message);
        }

        const trimFullName = trim(fullName);
        if (trimFullName) {
          user.fullName = trimFullName;
        }
        if (gender) {
          user.gender = gender;
        }
        if (dateOfBirth && dayjs(dateOfBirth).isValid()) {
          user.dateOfBirth = dayjs(dateOfBirth).format('YYYY-MM-DD');
        }
        if (email && email !== user.email) {
          user.email = email;
        }
        if (password) {
          user.password = this.hashPassword(password);
        }
        if (typeof status !== 'undefined') {
          user.status = status;
        }
        // roleIds from UpdateUserDto is intentionally ignored — customers
        // carry no roles since the admin/user split.
        if (organizationId) {
          const organization = await getRepository(Organization).findOne({
            where: { id: organizationId },
          });
          if (!organization) {
            const message: string = await this.i18n.t('organization.notFound', {
              lang,
            });

            throw new BadRequestException(message);
          }

          user.organizations = [organization];
        }
        if (countryId) {
          const country = await getRepository(Countries).findOne({
            where: { id: countryId },
          });
          if (!country) {
            const message: string = await this.i18n.t('country.notFound', {
              lang,
            });

            throw new BadRequestException(message);
          }

          user.country = country;
        }

        return await transactionManager.getRepository(User).save(user);
      })
      .catch(async (err) => {
        if (err?.status === HttpStatus.BAD_REQUEST) {
          throw err;
        } else {
          const message: string = await this.i18n.t('user.cannotUpdateUser', {
            lang,
          });

          throw new BadRequestException(message);
        }
      });
  }

  async updateProfile(
    id: number,
    {
      fullName,
      gender,
      dateOfBirth,
      address,
      email,
      identificationCode,
      organizationId,
      countryId,
    }: UpdateProfileDto,
    lang: string,
  ) {
    const nFullName = trim(fullName);
    if (!nFullName) {
      const message: string = await this.i18n.t('user.fullName.notEmpty', {
        lang,
      });
      throw new BadRequestException(message);
    }

    const user: User = await this.userRepository.findOne({
      where: { id },
      relations: ['organizations', 'country'],
    });
    if (!user) {
      const message: string = await this.i18n.t('user.notFound', { lang });
      throw new BadRequestException(message);
    }

    if (nFullName) {
      user.fullName = nFullName;
    }
    if (gender) {
      user.gender = gender;
    }
    const trimAddress = trim(address);
    if (trimAddress) {
      user.address = trimAddress;
    }
    if (email && email !== user.email) {
      user.email = email;
    }
    if (dateOfBirth && dayjs(dateOfBirth).isValid()) {
      user.dateOfBirth = dayjs(dateOfBirth).format('YYYY-MM-DD');
    }
    const trimICode = trim(identificationCode);
    if (trimICode) {
      user.identificationCode = trimICode;
    }
    if (organizationId) {
      const organization = await getRepository(Organization).findOne({
        where: { id: organizationId },
      });
      if (!organization) {
        const message: string = await this.i18n.t('organization.notFound', {
          lang,
        });
        throw new BadRequestException(message);
      }

      user.organizations = [organization];
    }

    if (countryId) {
      const country = await getRepository(Countries).findOne({
        where: { id: countryId },
      });
      if (!country) {
        const message: string = await this.i18n.t('country.notFound', {
          lang,
        });
        throw new BadRequestException(message);
      }

      user.country = country;
    }

    return await this.userRepository.save(user);
  }

  async uploadAvatar(
    id: number,
    fileDto: FileDto,
    lang: string,
  ): Promise<File> {
    const user: User = await this.userRepository.findOne({
      where: { id },
      relations: ['avatar'],
    });

    if (!user) {
      const message: string = await this.i18n.t('user.notFound', { lang });

      throw new BadRequestException(message);
    }

    const oldAvatar: File = user.avatar;

    const filesDto: FileDto[] = [fileDto].filter((file: FileDto) => !!file);

    const files: File[] = await this.fileService.uploadFiles(
      filesDto,
      user,
      lang,
    );

    await this.userRepository.update(id, { avatar: files[0] });

    if (oldAvatar) {
      await this.fileService.remove(oldAvatar.id, lang);
    }

    return files[0];
  }

  async changePassword(
    id: number,
    { newPassword, oldPassword }: ChangePasswordDto,
    lang: string,
  ): Promise<boolean> {
    const isValid: boolean = await this.comparePassword(id, oldPassword);

    if (!isValid) {
      const message: string = await this.i18n.t('user.oldPasswordInvalid', {
        lang,
      });

      throw new BadRequestException(message);
    }

    const password: string = this.hashPassword(oldPassword);
    const newPasswordHash: string = this.hashPassword(newPassword);

    if (password === newPasswordHash) {
      const message: string = await this.i18n.t('user.passwordNotSame', {
        lang,
      });

      throw new BadRequestException(message);
    }

    const update: UpdateResult = await this.userRepository.update(
      { id },
      { password: newPasswordHash },
    );

    if (update.affected === 1) {
      return true;
    }

    return false;
  }

  async resetPassword(id: number, password: string): Promise<boolean> {
    const update: UpdateResult = await this.userRepository.update(id, {
      password: this.hashPassword(password),
    });

    if (update.affected === 1) {
      return true;
    }

    return false;
  }

  // async remove(id: number, user: User, lang: string): Promise<DeleteResult> {
  //   if (user.id === id) {
  //     const message: string = await this.i18n.t('user.cannotDeleteMyselft', {
  //       lang,
  //     });

  //     throw new BadRequestException(message);
  //   }

  //   const respUser: User = await this.userRepository.findOne(id);

  //   if (!respUser) {
  //     const message: string = await this.i18n.t('user.notFound', { lang });

  //     throw new BadRequestException(message);
  //   }

  //   return await this.userRepository.update({ id }, { deletedAt: dayjs() });
  // }

  async sharePoint(
    { amount, phone, message }: SharePointDto,
    userId: number,
    lang: string,
  ): Promise<boolean> {
    const nPhone: string = phone.replace('+', '');

    const [user, userReceiver]: [User, User] = await Promise.all([
      this.userRepository.findOne({ where: { id: userId } }),
      this.userRepository.findOne({ where: { phone: nPhone } }),
    ]);

    if (!userReceiver) {
      const message: string = await this.i18n.t('user.receiver.notFound', {
        lang,
      });
      throw new BadRequestException(message);
    }

    // check if user not verified
    if (!user.isVerifyKyc) {
      const message: string = await this.i18n.t('user.share.notVerified', {
        lang,
      });
      throw new BadRequestException(message);
    }

    // check if user receive point not verified
    if (!userReceiver.isVerifyKyc) {
      const message: string = await this.i18n.t('user.receiver.notVerified', {
        lang,
      });
      throw new BadRequestException(message);
    }

    // check amount
    const userPoint: number = user.points;
    if (userPoint < +amount) {
      const message: string = await this.i18n.t('user.point.notEnough', {
        lang,
      });
      throw new BadRequestException(message);
    }

    // thực hiện chuyển điểm
    return await this.userRepository.manager
      .transaction(async (transactionManager: EntityManager) => {
        // lock both wallets, in deterministic id order, so opposite-direction
        // transfers cannot deadlock; the sender balance is re-checked under
        // lock below
        let senderWallet: WalletSnapshot;
        for (const id of [user.id, userReceiver.id].sort((a, b) => a - b)) {
          const snapshot = await this.walletService.lockWallet(
            transactionManager,
            id,
          );
          if (id === user.id) senderWallet = snapshot;
        }

        if (senderWallet.points < +amount) {
          const message: string = await this.i18n.t('user.point.notEnough', {
            lang,
          });
          throw new BadRequestException(message);
        }

        // share point
        const shareBill = new Bill();
        shareBill.amount = Number(amount);
        shareBill.points = Number(amount);
        shareBill.action = BillAction.SHARE_POINT;
        shareBill.type = BillType.BALANCE;
        shareBill.userId = user.id;
        shareBill.userShareId = user.id;
        shareBill.userReceiverId = userReceiver.id;
        shareBill.transactionType = TransactionType.NO_REVENUE;
        shareBill.description = message || null;

        const receiverBill = new Bill();
        receiverBill.amount = Number(amount);
        receiverBill.points = Number(amount);
        receiverBill.action = BillAction.RECEIVE_POINT;
        receiverBill.type = BillType.BALANCE;
        receiverBill.userId = userReceiver.id;
        receiverBill.userShareId = user.id;
        receiverBill.userReceiverId = userReceiver.id;
        receiverBill.transactionType = TransactionType.NO_REVENUE;
        receiverBill.description = message || null;

        await Promise.all([
          this.walletService.adjust(transactionManager, user.id, {
            points: -Number(amount),
          }),
          this.walletService.adjust(transactionManager, userReceiver.id, {
            points: Number(amount),
          }),
          transactionManager.getRepository(Bill).save(shareBill),
          transactionManager.getRepository(Bill).save(receiverBill),
        ]);

        return true;
      })
      .catch(async (err) => {
        console.log('🛑️ ~ Errors sharePoint', err);
        const message: string = await this.i18n.t('user.sharePoint.error', {
          lang,
        });
        throw new BadRequestException(message);
      });
  }

  /**
   *@WHAT :request delete user
   *@param -
   *@return :
   *@createdBy :TienND (2022-12-15)
   *@updatedBy :
   */
  async requestDeleteUser(user: User): Promise<any> {
    try {
      const userRent = await getRepository(Rent)
        .createQueryBuilder('rent')
        .leftJoinAndSelect('rent.user', 'user')
        .where('user.id = :uId', { uId: user.id })
        .andWhere('rent.status IN (:...rStatus)', {
          rStatus: [
            RentStatus.ACTIVE,
            RentStatus.TEMPORARY,
            RentStatus.PENDING_RENT,
            RentStatus.PENDING_RETURN,
          ],
        })
        .getOne();
      if (userRent)
        throw new BadRequestException(
          'Bạn đang trong quá trình thuê xe. Vui lòng hoàn tất trả xe để tiếp tục.',
        );

      user.deletedAt = dayjs().toDate();
      user.status = Status.INACTIVE;
      await getRepository(User).save(user);

      return true;
    } catch (err) {
      console.log('🚀️ ~ error request delete user', err);

      throw err;
    }
  }

  async adminDepositUserPoint(
    userId: number,
    admin: Admin,
    payload: AdminDepositUserPointDto,
    lang: string,
  ) {
    const { amount, description } = payload;

    try {
      const user = await this.userRepository.findOne({
        where: { id: userId },
      });

      if (!user) throw new BadRequestException('Không tìm thấy người dùng');

      await this.userRepository.manager.transaction(
        async (transactionManager: EntityManager) => {
          const nBill = new Bill();
          nBill.amount = amount;
          nBill.points = amount;
          nBill.action = BillAction.ADMIN_DEPOSIT_USER_POINT;
          nBill.type = BillType.BALANCE;
          nBill.createdById = admin.id;
          nBill.userId = user.id;
          nBill.description = description || null;
          nBill.transactionType = TransactionType.NO_REVENUE;

          await transactionManager.getRepository(Bill).save(nBill);

          await this.walletService.lockWallet(transactionManager, user.id);
          await this.walletService.adjust(transactionManager, user.id, {
            points: Number(amount),
          });
        },
      );

      return true;
    } catch (error) {
      console.log('🛑️ ~ Errors [adminDepositUserPoint]::::', error);
      throw error;
    }
  }

  async adminToggleStatusUser(
    userId: number,
    admin: Admin,
    { status }: AdminToggleUserStatusDto,
    lang: string,
  ) {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      withDeleted: true,
    });
    if (!user) throw new BadRequestException('Không tìm thấy người dùng');

    try {
      user.status = status;
      if (status === Status.ACTIVE) {
        user.deletedAt = null;
      } else {
        user.deletedAt = dayjs().toDate();
      }

      await this.userRepository.save(user);

      return true;
    } catch (error) {
      throw error;
    }
  }
}
