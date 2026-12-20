import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env['E2E_PORT'] ?? 3210);
const baseURL = process.env['E2E_BASE_URL'] ?? `http://localhost:${PORT}`;

/**
 * Browser tests run against a production build (the only build whose behaviour matters for
 * performance and hydration). The preview tool is enabled so every template can be exercised.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env['CI']),
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: { baseURL, trace: 'retain-on-failure' },
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' } },
  snapshotPathTemplate: '{testDir}/__screenshots__/{projectName}/{testFilePath}/{arg}{ext}',
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 900 } },
    },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  // Set E2E_BASE_URL to test an already-running server instead of building one.
  ...(process.env['E2E_BASE_URL']
    ? {}
    : {
        webServer: {
          command: `pnpm exec next build && pnpm exec next start -p ${PORT}`,
          url: `${baseURL}/`,
          timeout: 600_000,
          reuseExistingServer: !process.env['CI'],
          env: { EVERLUNE_ENABLE_PREVIEW: '1', NEXT_TELEMETRY_DISABLED: '1' },
        },
      }),
});
