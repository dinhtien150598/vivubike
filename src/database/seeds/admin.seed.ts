import Role from '@modules/admin/role/entities/role.entity';
import { Roles } from '@modules/admin/role/role.constant';
import Admin from '@modules/admin/entities/admin.entity';
import * as bcrypt from 'bcrypt';
import { Connection } from 'typeorm';

/**
 * Seed the SUPER_ADMIN staff account (ADMIN table) from ADMIN_USERNAME /
 * ADMIN_PASSWORD / ADMIN_PHONE. Create-if-missing by `username`: if the
 * account already exists this seed does NOTHING — no password reset, no
 * role re-assignment (the old boot seeder reset both on every start).
 * Customers (User table) are not touched. Fails loudly when the env
 * vars are missing.
 */
export class AdminSeed {
  async run(
    connection: Connection,
  ): Promise<{ inserted: number; updated: number; skipped: number }> {
    const adminUsername = process.env.ADMIN_USERNAME;
    const adminPassword = process.env.ADMIN_PASSWORD;
    const adminPhone = process.env.ADMIN_PHONE;

    if (!adminUsername || !adminPassword || !adminPhone) {
      throw new Error(
        'admin seed: ADMIN_USERNAME | ADMIN_PASSWORD | ADMIN_PHONE missing in env',
      );
    }

    const repo = connection.getRepository(Admin);

    const admin = await repo.findOne({
      where: { username: adminUsername },
    });
    if (admin) {
      return { inserted: 0, updated: 0, skipped: 1 };
    }

    const adminRole = await connection
      .getRepository(Role)
      .findOne({ where: { name: Roles.SUPER_ADMIN } });
    if (!adminRole) {
      throw new Error(
        'admin seed: SUPER_ADMIN role not found — run the role seed first',
      );
    }

    const staff = new Admin();
    staff.username = adminUsername;
    staff.email = 'admin@gmail.com';
    staff.fullName = 'SUPER_ADMIN';
    staff.phone = adminPhone;
    // Same bcrypt scheme as AdminService.hashPassword (cost 12), inlined so
    // the seed does not depend on Nest DI.
    staff.password = bcrypt.hashSync(adminPassword, 12);
    staff.roles = [adminRole];

    await repo.save(staff);

    return { inserted: 1, updated: 0, skipped: 0 };
  }
}
