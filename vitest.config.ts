import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/**
 * Unit test runner (roadmap 3.7 — replaced the never-wired jest 27).
 *
 * Alias map mirrors tsconfig.json paths (@common/@modules/@shared) so
 * specs can import source modules the same way the app does. Tests are
 * pure unit tests (no DB) — live trip-flow verification stays with the
 * manual mock-telemetry curl suite (see docs/).
 */
const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@common': r('./src/common'),
      '@modules': r('./src/modules'),
      '@shared': r('./src/shared'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.spec.ts', 'test/**/*.spec.ts'],
  },
});
