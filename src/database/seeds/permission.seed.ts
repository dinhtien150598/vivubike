import { apis as defaultApis } from '@common/constants/api.constant';
import Permission from '@modules/admin/permission/entities/permission.entity';
import { Connection } from 'typeorm';

/**
 * Seed one permission per API name from the api catalog.
 * The catalog is deduplicated by name before the upsert: the same
 * permission name appears in more than one group (e.g. *_TEMPLATE) and
 * permission.name is unique, so inserting it twice would fail.
 * Create-if-missing by `name`.
 */
export class PermissionSeed {
  async run(
    connection: Connection,
  ): Promise<{ inserted: number; updated: number; skipped: number }> {
    const repo = connection.getRepository(Permission);

    let inserted = 0;
    let skipped = 0;

    for (const api of [...new Set(defaultApis)]) {
      const permission = await repo.findOne({ where: { name: api } });
      if (permission) {
        skipped++;
        continue;
      }

      const nPermission = new Permission();
      nPermission.apis = [api];
      nPermission.name = api;

      await repo.save(nPermission);
      inserted++;
    }

    return { inserted, updated: 0, skipped };
  }
}
