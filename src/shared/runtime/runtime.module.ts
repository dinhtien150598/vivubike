import { Global, Module } from '@nestjs/common';
import { resolveProcessRole, RUNTIME_ROLE } from './runtime.constants';

/**
 * Task 3.2 — resolves PROCESS_ROLE from env once (module init) and
 * exposes it as RUNTIME_ROLE. @Global so any service (trip-maintenance
 * BullMQ worker fleet is the current consumer) can `@Inject(RUNTIME_ROLE)`
 * without importing the module everywhere.
 */
@Global()
@Module({
  providers: [
    {
      provide: RUNTIME_ROLE,
      useFactory: () => resolveProcessRole(),
    },
  ],
  exports: [RUNTIME_ROLE],
})
export class RuntimeModule {}
