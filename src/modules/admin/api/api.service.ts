import { getRepository } from '@common/utils/legacy-repository';
import { Injectable } from '@nestjs/common';
import Permission from '@modules/admin/permission/entities/permission.entity';
import { AllApiRequiredPermission } from '@common/constants/api.constant';

@Injectable()
export class ApiService {
  async listAllApiByGroup() {
    const permissions = await getRepository(Permission).find({});

    const data = AllApiRequiredPermission.map((item) => {
      const listApiMapPermission = item.apis
        .map((api) => {
          const { key, value } = api;
          const permission = permissions.filter((i) => i.name === key)[0];

          return {
            ...permission,
            value,
          };
        })
        .filter((v) => v);

      return {
        groupKey: item.groupKey,
        groupValue: item.groupValue,
        apis: listApiMapPermission,
      };
    });

    return data;
  }
}
