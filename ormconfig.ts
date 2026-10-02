import 'dotenv/config';
import { DataSource } from 'typeorm';

/**
 * TypeORM CLI config (v0.2 — read automatically by `npm run typeorm:*`).
 *
 * Runtime connection lives in src/modules/database/database.module.ts
 * (autoLoadEntities); this file exists for the migration CLI only.
 * Keep both in sync when connection settings change.
 *
 * `entities` is used by `migration:generate` to diff against the DB.
 * Entity files use tsconfig path aliases, so the CLI must run through
 * `ts-node -r tsconfig-paths/register` (see the `typeorm` npm script).
 */
const dataSource = new DataSource({
  type: 'postgres',
  host: process.env.POSTGRES_HOST,
  port: +(process.env.POSTGRES_PORT || 5432),
  username: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  database: process.env.POSTGRES_DB,
  // Used by `migration:generate` to diff entities against the DB.
  // Runtime uses autoLoadEntities (see database.module.ts) instead.
  entities: ['src/modules/**/*.entity.ts'],
  migrations: [
    process.env.APP_ENV === 'production'
      ? 'dist/migrations/*.js'
      : 'src/migrations/*.ts',
  ],
  migrationsRun: false,
  synchronize: false,
  extra: {
    connectionLimit: 10,
  },
});

export default dataSource;
