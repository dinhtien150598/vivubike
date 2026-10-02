import { DataSource, EntityTarget, ObjectLiteral, Repository } from 'typeorm';

/**
 * DEPRECATED compat bridge for the TypeORM 0.2-era global
 * `getRepository()` call sites (300+ across the codebase). The
 * DataSource is registered once by DatabaseModule at boot.
 *
 * Do NOT use in new code — inject `@InjectRepository(...)` or
 * `@InjectDataSource()` instead. This bridge exists so the 0.2→0.3
 * upgrade did not have to touch every call site at once; remove
 * call sites incrementally and delete this file when the last one is
 * gone.
 */
let legacyDataSource: DataSource | null = null;

export function setLegacyDataSource(ds: DataSource): void {
  legacyDataSource = ds;
}

/**
 * True once DatabaseModule has run setLegacyDataSource. Consumers that
 * start in parallel with boot (BullMQ workers — see
 * TripMaintenanceService) use it to wait out the bootstrap instead of
 * racing the bridge hook.
 */
export function isLegacyDataSourceReady(): boolean {
  return legacyDataSource !== null;
}

export function getRepository<Entity extends ObjectLiteral>(
  target: EntityTarget<Entity> | string,
): Repository<Entity> {
  if (!legacyDataSource) {
    throw new Error(
      'Legacy DataSource not initialized — DatabaseModule must boot before repositories are used',
    );
  }
  return legacyDataSource.getRepository<Entity>(target);
}
