import { defineConfig } from 'vitest/config';

/** Root Vitest config: each package owns a project config next to its sources. */
export default defineConfig({
  test: {
    projects: ['packages/*/vitest.config.ts', 'apps/*/vitest.config.ts'],
  },
});
