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
