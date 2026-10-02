import { getRepository } from '@common/utils/legacy-repository';
import Admin from '@modules/admin/entities/admin.entity';
import Permission from '@modules/admin/permission/entities/permission.entity';
import { PermissionService } from '@modules/admin/permission/permission.service';
import {
  BadRequestException,
  ForbiddenException,
  forwardRef,
  Inject,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { removeAccents, removeSpecialCharacters } from '@common/utils/common';
import { List } from '@common/utils/list-response';
import { OrderBy } from '@common/utils/order-by';
import { pageParams, toList } from '@common/utils/pagination';
import * as dayjs from 'dayjs';
import { lowerCase, toUpper, trim } from 'lodash';
import { I18nService } from 'nestjs-i18n';
import {
  DeleteResult,
  FindOperator,
  Like,
  Raw,
  Repository,
  SelectQueryBuilder,
} from 'typeorm';
import { CreateRoleDto } from './dto/create-role.dto';
import { ListRoleDto, SortByRole } from './dto/list-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import Role from './entities/role.entity';
import { Roles } from './role.constant';

@Injectable()
export class RoleService {
  constructor(
    @InjectRepository(Role)
    private roleRepository: Repository<Role>,
    private readonly i18n: I18nService,
    @Inject(forwardRef(() => PermissionService))
    private readonly permissionService: PermissionService,
  ) {}

  async addDefaultRole(): Promise<void> {
    await Promise.all(
      Object.values(Roles).map(async (name: Roles) => {
        const role: Role = await this.roleRepository.findOne({
          where: { name },
        });
        const permissions = await getRepository(Permission).find({
          withDeleted: false,
        });

        if (!role) {
          const nRole: Role = new Role();
          nRole.name = name;
          nRole.deleteable = false;

          if (name === Roles.SUPER_ADMIN) {
            nRole.permissions = permissions;

            await getRepository(Role).save(nRole);
            return;
          }

          await this.roleRepository.save(nRole);
          return;
        } else {
          if (name === Roles.SUPER_ADMIN) {
            role.permissions = permissions;

            await getRepository(Role).save(role);
            return;
          }
        }
      }),
    );
  }

  async can(roles: Role[], api: string): Promise<boolean> {
    const valid: boolean[] = (
      await Promise.all(
        roles.map(async (r: Role) => {
          if (!r.isActive) return false;

          const permissions = r.permissions;
          const result = permissions.map((p: Permission) =>
            p.apis.includes(api),
          );

          return result;
        }),
      )
    ).flat();

    return valid.some((v: boolean) => v);
  }

  async create(
    { name, description, isActive, userIds, permissionIds }: CreateRoleDto,
    lang: string,
  ): Promise<Role> {
    // const nName: string = removeAccents(name);
    const nName = trim(name);
    if (!nName) {
      const message: string = await this.i18n.t('role.nameInvalid', { lang });

      throw new BadRequestException(message);
    }

    // const upperName = toUpper(nName);
    // const role: Role = await this.roleRepository.findOne({
    //   where: { name: upperName },
    // });

    // if (role) {
    //   const message: string = await this.i18n.t('role.existed', { lang });

    //   throw new ForbiddenException(message);
    // }

    const nRole: Role = new Role();
    nRole.name = nName;
    nRole.description = description;
    nRole.isActive = isActive;

    const setPermissionIds: number[] = [...new Set(permissionIds)];

    const permissions: Permission[] = await Promise.all(
      setPermissionIds.map(
        async (permissionId: number) =>
          await this.permissionService.findByCondition({ id: permissionId }),
      ),
    );
    nRole.permissions = permissions.filter((p: Permission) => !!p);

    // `userIds` on the DTO now carries ADMIN ids — roles attach to staff
    // accounts only since the admin/user split.
    const setAdminIds: number[] = [...new Set(userIds)];
    const admins: Admin[] = await Promise.all(
      setAdminIds.map(
        async (adminId: number) =>
          await getRepository(Admin).findOne({ where: { id: adminId } }),
      ),
    );

    nRole.admins = admins.filter((admin: Admin) => !!admin);

    return await this.roleRepository.save(nRole);
  }

  async find(query: ListRoleDto): Promise<List<Role>> {
    const {
      sortBy = SortByRole.ID,
      orderBy = OrderBy.ASC,
      name,
      isActive,
    } = query;

    const { page, limit, skip } = pageParams(query);
    const nName: string = trim(name);

    let queryBuilder: SelectQueryBuilder<Role> = getRepository(Role)
      .createQueryBuilder('role')
      .leftJoinAndSelect('role.permissions', 'permissions')
      .andWhere('role.name NOT IN (:...rName)', {
        rName: [Roles.SUPER_ADMIN],
      });

    if (nName) {
      queryBuilder = queryBuilder.andWhere('role.name LIKE :name', {
        name: `%${nName}%`,
      });
    }

    if (typeof isActive !== 'undefined') {
      queryBuilder = queryBuilder.andWhere(`role.isActive = :rStatus`, {
        rStatus: isActive,
      });
    }

    const [data, total]: [Role[], number] = await queryBuilder
      .take(limit)
      .skip(skip)
      .orderBy(`role.${sortBy}`, orderBy)
      .getManyAndCount();

    return toList([data, total], page, limit);
  }

  async findOne(id: number, lang: string): Promise<Role> {
    const role: Role = await this.roleRepository.findOne({
      where: { id },
      relations: ['admins', 'permissions'],
    });

    if (!role) {
      const message: string = await this.i18n.t('role.notFound', { lang });

      throw new BadRequestException(message);
    }

    return role;
  }

  async findByCondition(
    condition: Record<string, string | number>,
  ): Promise<Role> {
    return await this.roleRepository.findOne(condition);
  }

  async update(
    id: number,
    { name, description, isActive, userIds, permissionIds }: UpdateRoleDto,
    lang: string,
  ): Promise<Role> {
    const trimName = trim(name);
    if (!trimName) {
      const message: string = await this.i18n.t('role.nameInvalid', { lang });

      throw new BadRequestException(message);
    }

    const defaultRoles: string[] = Object.values(Roles);
    const upperName = toUpper(trimName);
    const isNameForbid: boolean = defaultRoles.includes(upperName);

    const role: Role = await this.findOne(id, lang);
    const isRoleDefault: boolean = defaultRoles.includes(role.name);

    role.description = description;
    role.isActive = isActive;

    if (isRoleDefault && role.name !== upperName) {
      const message: string = await this.i18n.t('role.changeNameDefault', {
        lang,
      });

      throw new BadRequestException(message);
    }

    if (!isNameForbid && role.deleteable) {
      role.name = trimName;
    }

    if (isNameForbid && !isRoleDefault) {
      const message: string = await this.i18n.t('role.unique', {
        lang,
        args: { roleName: name },
      });

      throw new BadRequestException(message);
    }

    const setPermissionIds: number[] = [...new Set(permissionIds)];

    const permissions: Permission[] = await Promise.all(
      setPermissionIds.map(
        async (permissionId: number) =>
          await this.permissionService.findByCondition({ id: permissionId }),
      ),
    );

    role.permissions = permissions.filter((p: Permission) => !!p);

    // `userIds` on the DTO now carries ADMIN ids — roles attach to staff
    // accounts only since the admin/user split.
    const setAdminIds: number[] = [...new Set(userIds)];

    const admins: Admin[] = await Promise.all(
      setAdminIds.map(
        async (adminId: number) =>
          await getRepository(Admin).findOne({ where: { id: adminId } }),
      ),
    );

    role.admins = admins.filter((admin: Admin) => !!admin);

    return await this.roleRepository.save(role);
  }

  async remove(id: number, lang: string): Promise<DeleteResult> {
    const role: Role = await this.findOne(id, lang);

    if (!role.deleteable) {
      const message: string = await this.i18n.t('role.deleteable', {
        lang,
        args: { roleName: role.name },
      });

      throw new ForbiddenException(message);
    }

    return await this.roleRepository.update(id, { deletedAt: dayjs() });
  }
}
