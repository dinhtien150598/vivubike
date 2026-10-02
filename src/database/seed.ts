import 'dotenv/config';
import 'reflect-metadata';
import { AdminSeed } from './seeds/admin.seed';
import { CommuneSeed } from './seeds/commune.seed';
import { CountriesSeed } from './seeds/countries.seed';
import { DistrictSeed } from './seeds/district.seed';
import { NotificationTopicSeed } from './seeds/notification-topic.seed';
import { OrganizationSeed } from './seeds/organization.seed';
import { PaymentMethodSeed } from './seeds/payment-method.seed';
import { PermissionSeed } from './seeds/permission.seed';
import { RoleSeed } from './seeds/role.seed';
import { SystemConfigSeed } from './seeds/system-config.seed';
import { TicketSeed } from './seeds/ticket.seed';
import { Connection, ConnectionOptions, createConnection } from 'typeorm';

/**
 * Standalone seed runner (`npm run seed`).
 *
 * Seeds are idempotent and are NOT executed at app boot. Run
 * `npm run migration:run` first (schema), then `npm run seed` (data).
 *
 * The connection options mirror ormconfig.ts (kept in sync by hand —
 * that file is excluded from the build and must not be imported here).
 * Entities use tsconfig path aliases, so this script must run through
 * `ts-node -r tsconfig-paths/register`.
 */
const connectionOptions: ConnectionOptions = {
  type: 'postgres',
  host: process.env.POSTGRES_HOST,
  port: +(process.env.POSTGRES_PORT || 5432),
  username: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  database: process.env.POSTGRES_DB,
  entities: ['src/modules/**/*.entity.ts'],
  synchronize: false,
};

interface SeedResult {
  inserted: number;
  updated: number;
  skipped: number;
}

interface Seed {
  name: string;
  run(connection: Connection): Promise<SeedResult>;
}

const seeds: Seed[] = [
  { name: 'system-config', run: (c) => new SystemConfigSeed().run(c) },
  { name: 'payment-method', run: (c) => new PaymentMethodSeed().run(c) },
  { name: 'countries', run: (c) => new CountriesSeed().run(c) },
  { name: 'organization', run: (c) => new OrganizationSeed().run(c) },
  { name: 'district', run: (c) => new DistrictSeed().run(c) },
  { name: 'commune', run: (c) => new CommuneSeed().run(c) },
  { name: 'permission', run: (c) => new PermissionSeed().run(c) },
  { name: 'role', run: (c) => new RoleSeed().run(c) },
  { name: 'admin', run: (c) => new AdminSeed().run(c) },
  {
    name: 'notification-topic',
    run: (c) => new NotificationTopicSeed().run(c),
  },
  { name: 'ticket', run: (c) => new TicketSeed().run(c) },
];

async function main(): Promise<void> {
  const connection = await createConnection(connectionOptions);

  let failed = false;
  try {
    for (const seed of seeds) {
      const { inserted, updated, skipped } = await seed.run(connection);
      console.log(
        `[seed] ${seed.name}: inserted ${inserted}, updated ${updated}, skipped ${skipped}`,
      );
    }
  } catch (error) {
    failed = true;
    console.error('[seed] FAILED:', error?.message || error);
  } finally {
    await connection.close();
  }

  if (failed) {
    process.exit(1);
  }
}

main().catch((error) => {
  console.error('[seed] FAILED:', error?.message || error);
  process.exit(1);
});
