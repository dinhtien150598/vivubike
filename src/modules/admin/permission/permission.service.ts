import { apis as defaultApis } from '@common/constants/api.constant';
import { RoleService } from '@modules/admin/role/role.service';
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { List } from '@common/utils/list-response';
import { OrderBy } from '@common/utils/order-by';
import { pageParams, toList } from '@common/utils/pagination';
import * as dayjs from 'dayjs';
import { lowerCase, toUpper, trim } from 'lodash';
import { I18nService } from 'nestjs-i18n';
import { DeleteResult, FindOperator, Raw, Repository } from 'typeorm';
import { CreatePermissionDto } from './dto/create-permission.dto';
import { ListPermissionDto, SortByPermission } from './dto/list-permission.dto';
import { UpdatePermissionDto } from './dto/update-permission.dto';
import Permission from './entities/permission.entity';

@Injectable()
export class PermissionService {
  constructor(
    @InjectRepository(Permission)
    private permissionRepository: Repository<Permission>,
    private readonly i18n: I18nService,
  ) {}

  async initDefaultPermission(): Promise<void> {
    // Deduplicate before the parallel upsert: the api catalog contains
    // the same permission name in more than one group (e.g. *_TEMPLATE),
    // and two concurrent inserts of the same name violate the unique
    // constraint on permission.name and crash boot.
    await Promise.all(
      [...new Set(defaultApis)].map(async (api: string) => {
        const permission = await this.permissionRepository.findOne({
          where: { name: api },
        });

        if (!permission) {
          const nPermission = new Permission();
          nPermission.apis = [api];
          nPermission.name = api;

          await this.permissionRepository.save(nPermission);
        }

        return;
      }),
    );

    // const permission = await this.permissionRepository.findOne({
    //   where: { name: Roles.SUPER_ADMIN },
    // });

    // if (!permission) {
    //   const nPermission = new Permission();
    //   nPermission.name = Roles.SUPER_ADMIN;
    //   nPermission.apis = defaultApis;

    //   await this.permissionRepository.save(nPermission);
    // } else {
    //   permission.apis = defaultApis;

    //   await this.permissionRepository.save(permission);
    // }
    // return;
  }

  async create(
    { name, description, apis }: CreatePermissionDto,
    lang: string,
  ): Promise<Permission> {
    const nName = trim(name);
    const permission = await this.permissionRepository.findOne({
      where: { name: nName },
    });

    if (permission) {
      const message: string = await this.i18n.t('permission.existed', { lang });

      throw new BadRequestException(message);
    }

    const nPermission = new Permission();

    nPermission.name = name;
    nPermission.description = description;

    const setApis: string[] = [...new Set(apis)];
    const newApis: string[] = setApis.filter((api: string) =>
      defaultApis.includes(api),
    );

    nPermission.apis = newApis;

    return await this.permissionRepository.save(nPermission);
  }

  async find(query: ListPermissionDto): Promise<List<Permission>> {
    const {
      sortBy = SortByPermission.ID,
      orderBy = OrderBy.ASC,
      name,
      role,
    } = query;

    const { page, limit, skip } = pageParams(query);

    const filters: {
      name?: FindOperator<string>;
      role?: { name: string };
    } = {};

    const nName: string = trim(name);

    if (nName) {
      filters.name = Raw((alias: string) => `LOWER(${alias}) Like :value`, {
        value: `%${lowerCase(nName)}%`,
      });
    }

    if (role) {
      filters.role = { name: toUpper(role) };
    }

    const [data, total]: [Permission[], number] =
      await this.permissionRepository.findAndCount({
        where: filters,
        order: { [sortBy]: orderBy },
        take: limit,
        skip,
      });

    return toList([data, total], page, limit);
  }

  async findOne(id: number, lang: string): Promise<Permission> {
    const permission = await this.permissionRepository.findOne({
      where: { id },
      relations: ['role'],
    });

    if (!permission) {
      const message: string = await this.i18n.t('permission.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    return permission;
  }

  async findByCondition(
    condition: Record<string, string | number | string[]>,
  ): Promise<Permission> {
    return await this.permissionRepository.findOne(condition);
  }

  async update(
    id: number,
    { name: nName, description, apis }: UpdatePermissionDto,
    lang: string,
  ): Promise<Permission> {
    const name: string = trim(nName);

    const permission: Permission = await this.findOne(id, lang);

    permission.name = name || permission.name;
    permission.description = description || permission.description;

    const setApis: string[] = [...new Set(apis)];

    const newApis: string[] = setApis.filter((api: string) =>
      defaultApis.includes(api),
    );

    permission.apis = newApis.length ? newApis : permission.apis;

    return await this.permissionRepository.save(permission);
  }

  async remove(id: number, lang: string): Promise<DeleteResult> {
    await this.findOne(id, lang);

    return await this.permissionRepository.update(id, { deletedAt: dayjs() });
  }
}
