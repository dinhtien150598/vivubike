import { defineConfig } from 'vitest/config';

/**
 * External HTTP e2e runner (`npm run test:e2e`).
 *
 * Requires the full stack up: docker compose (postgres/redis/rabbitmq)
 * and the app on :4000 (E2E_BASE_URL overrides). Unlike the unit config
 * there are NO aliases on purpose — specs stay pure HTTP (fetch) + SQL
 * (pg) and never import src/**.
 *
 * Files run in parallel (vitest default): every fixture uses a unique
 * random suffix so specs never fight over rows. The one shared, contended
 * resource — POST /auth/login's 5/min/IP throttle — is handled inside
 * the login helper (Postgres slot gate + 429 backoff + token cache).
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/e2e/**/*.e2e-spec.ts'],
    // one flow involves vendor HTTP + two telemetry round-trips
    testTimeout: 60_000,
    // fixture setup includes login, which waits out the app's 5/min
    // throttle via the helpers' slot gate (~12.5s per fixture user)
    hookTimeout: 150_000,
    teardownTimeout: 10_000,
  },
});
