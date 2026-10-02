import Permission from '@modules/admin/permission/entities/permission.entity';
import Role from '@modules/admin/role/entities/role.entity';
import { Roles } from '@modules/admin/role/role.constant';
import { Connection } from 'typeorm';

/**
 * Seed the default roles (SUPER_ADMIN, ADMIN) — customers have no roles
 * since the admin/user split.
 * Create-if-missing by `name`; default roles are never deleteable.
 * SUPER_ADMIN gets the full permission list — also re-applied to an
 * existing SUPER_ADMIN so newly seeded permissions are picked up.
 */
export class RoleSeed {
  async run(
    connection: Connection,
  ): Promise<{ inserted: number; updated: number; skipped: number }> {
    const roleRepo = connection.getRepository(Role);
    const permissionRepo = connection.getRepository(Permission);

    const permissions = await permissionRepo.find({ withDeleted: false });

    let inserted = 0;
    let updated = 0;
    let skipped = 0;

    for (const name of Object.values(Roles)) {
      const role: Role = await roleRepo.findOne({ where: { name } });

      if (!role) {
        const nRole: Role = new Role();
        nRole.name = name;
        nRole.deleteable = false;

        if (name === Roles.SUPER_ADMIN) {
          nRole.permissions = permissions;
        }

        await roleRepo.save(nRole);
        inserted++;
        continue;
      }

      if (name === Roles.SUPER_ADMIN) {
        role.permissions = permissions;
        await roleRepo.save(role);
        updated++;
        continue;
      }

      skipped++;
    }

    return { inserted, updated, skipped };
  }
}
