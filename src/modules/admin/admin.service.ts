import {
  BadRequestException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { I18nService } from 'nestjs-i18n';
import * as bcrypt from 'bcrypt';
import { Not, Repository, SelectQueryBuilder } from 'typeorm';
import { Brackets } from 'typeorm';
import { lowerCase, trim } from 'lodash';
import { List } from '@common/utils/list-response';
import { pageParams, toList } from '@common/utils/pagination';
import { checkPhoneNumber } from '@common/utils/regex';
import Role from '@modules/admin/role/entities/role.entity';
import { Roles } from '@modules/admin/role/role.constant';
import { Status } from '@modules/user/user.constant';
import { ChangePasswordDto } from '@modules/user/dto/change-password.dto';
import Admin from './entities/admin.entity';
import { CreateStaffDto } from './dto/create-staff.dto';
import { ListStaffDto, SortByStaff } from './dto/list-staff.dto';

/**
 * Back-office staff accounts. Customers live in the User table — this
 * service never touches it (phone/username namespaces are per-table).
 */
@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(Admin)
    private readonly adminRepository: Repository<Admin>,
    private readonly i18n: I18nService,
  ) {}

  hashPassword(password: string): string {
    // bcrypt with a fixed cost — the HMAC-SHA256 "hash" this replaces
    // was unsalted and fast (brute-force friendly). Fresh-DB policy:
    // pre-existing HMAC rows are not supported, re-seed.
    return bcrypt.hashSync(password, 12);
  }

  async findById(id: number): Promise<Admin> {
    return this.adminRepository.findOne({
      where: { id },
      relations: ['roles', 'roles.permissions'],
    });
  }

  async findByUsername(username: string): Promise<Admin> {
    return this.adminRepository.findOne({
      where: { username },
      withDeleted: true,
    });
  }

  async comparePassword(id: number, password: string): Promise<boolean> {
    const admin: Admin = await this.adminRepository
      .createQueryBuilder('admin')
      .addSelect('admin.password')
      .where({ id })
      .getOne();

    if (!admin) return false;
    return bcrypt.compareSync(password, admin.password);
  }

  async updateTimeLogin(id: number): Promise<void> {
    await this.adminRepository.update({ id }, { lastLogin: new Date() });
  }

  /** Staff list for the back office. Excludes SUPER_ADMIN accounts. */
  async findStaff(query: ListStaffDto): Promise<List<Admin>> {
    const { sortBy = SortByStaff.ID, orderBy, status, roleId, search } = query;

    const { page, limit, skip } = pageParams(query);

    const queryBuilder: SelectQueryBuilder<Admin> = this.adminRepository
      .createQueryBuilder('admin')
      .leftJoinAndSelect('admin.roles', 'roles')
      .leftJoinAndSelect('admin.avatar', 'avatar')
      .where('roles.name NOT IN (:...rName)', {
        rName: [Roles.SUPER_ADMIN],
      });

    if (roleId) {
      queryBuilder.andWhere('roles.id = :roleId', { roleId });
    }
    if (status) {
      queryBuilder.andWhere('admin.status = :status', { status });
    }

    const trimSearch = trim(search);
    if (trimSearch) {
      const lowerSearch = lowerCase(trimSearch);
      queryBuilder
        .andWhere(
          new Brackets((qb) => {
            qb.where('LOWER(admin.username) LIKE :search')
              .orWhere('LOWER(admin.fullName) LIKE :search')
              .orWhere('LOWER(admin.email) LIKE :search');
          }),
        )
        .setParameter('search', `%${lowerSearch}%`);
    }

    queryBuilder.orderBy(`admin.${sortBy}`, orderBy).take(limit).skip(skip);

    const [data, total] = await queryBuilder.getManyAndCount();
    return toList([data, total], page, limit);
  }

  /**
   * Creates a staff account. Uniqueness is checked against the ADMIN
   * table only (per-table namespaces with customers).
   */
  async createStaff(
    {
      email,
      fullName,
      password,
      phone,
      status,
      roleIds,
      username,
    }: CreateStaffDto,
    lang: string,
  ): Promise<Admin> {
    try {
      const nPhone: string = phone.replace('+', '');
      const trimPhone = trim(nPhone);
      if (!checkPhoneNumber(trimPhone)) {
        const message: string = await this.i18n.t('user.phone.invalid', {
          lang,
        });

        throw new BadRequestException(message);
      }

      const trimUsername = trim(username);
      const existUsernameOrPhone = await this.adminRepository.findOne({
        where: [{ phone: trimPhone }, { username: trimUsername }],
      });
      if (existUsernameOrPhone) {
        const message: string = await this.i18n.t('user.existUsernameOrPhone', {
          lang,
        });

        throw new BadRequestException(message);
      }

      const staffRoles = await Promise.all(
        roleIds.map(async (roleId) => {
          const role = await this.adminRepository.manager
            .getRepository(Role)
            .findOne({
              where: { id: roleId, name: Not(Roles.SUPER_ADMIN) },
              withDeleted: false,
            });
          if (!role) {
            const message: string = await this.i18n.t('role.notFound', {
              lang,
            });

            throw new BadRequestException(message);
          }

          return role;
        }),
      );

      const staff: Admin = new Admin();
      staff.email = email || '';
      staff.phone = trimPhone;
      staff.fullName = trim(fullName);
      staff.password = this.hashPassword(password);
      staff.username = trimUsername;
      staff.status = status || Status.ACTIVE;
      staff.roles = staffRoles;

      return await this.adminRepository.save(staff);
    } catch (error) {
      if (error?.status === HttpStatus.BAD_REQUEST) {
        throw error;
      }
      const message: string = await this.i18n.t('user.errorCreate', {
        lang,
      });

      throw new BadRequestException(message);
    }
  }

  async findOneStaff(id: number, lang: string): Promise<Admin> {
    const staff = await this.adminRepository.findOne({
      where: { id },
      relations: ['roles', 'avatar'],
    });
    if (!staff) {
      const message: string = await this.i18n.t('user.notFound', { lang });

      throw new NotFoundException(message);
    }
    return staff;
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

    const oldHash = this.hashPassword(oldPassword);
    const newHash = this.hashPassword(newPassword);
    if (oldHash === newHash) {
      const message: string = await this.i18n.t('user.passwordNotSame', {
        lang,
      });

      throw new BadRequestException(message);
    }

    await this.adminRepository.update({ id }, { password: newHash });
    return true;
  }
}
