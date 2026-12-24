import { SAMPLES } from '@everlune/fixtures';
import { defineConfig, devices } from '@playwright/test';
import { MOCK_PORT, MOCKS, PROVIDERS } from './e2e/providers';

const PORT = Number(process.env['E2E_PORT'] ?? 3210);
const baseURL = process.env['E2E_BASE_URL'] ?? `http://localhost:${String(PORT)}`;

/**
 * Specs exercise the invitation itself, so the browser is a returning guest: every fixture
 * invitation is marked as already opened, and Floral's first-visit envelope (which hides the
 * page until tapped) stays closed. e2e/opening.spec.ts clears this to test the first visit.
 */
const returningGuest = {
  cookies: [],
  origins: [
    {
      origin: new URL(baseURL).origin,
      localStorage: SAMPLES.map((sample) => ({
        name: `everlune:opened:${sample.invitation.id}`,
        value: '1',
      })),
    },
  ],
};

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
  use: { baseURL, trace: 'retain-on-failure', storageState: returningGuest },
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
        webServer: [
          {
            command: `node e2e/mocks/providers.mjs`,
            url: `${MOCKS}/`,
            reuseExistingServer: !process.env['CI'],
            env: { E2E_MOCK_PORT: String(MOCK_PORT) },
          },
          {
            command: `pnpm exec next build && pnpm exec next start -p ${String(PORT)}`,
            url: `${baseURL}/`,
            timeout: 600_000,
            reuseExistingServer: !process.env['CI'],
            env: { EVERLUNE_ENABLE_PREVIEW: '1', NEXT_TELEMETRY_DISABLED: '1', ...PROVIDERS },
          },
        ],
      }),
});
