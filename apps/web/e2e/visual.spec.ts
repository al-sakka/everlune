import { expect, test } from '@playwright/test';
import { previewUrl, TEMPLATES } from './helpers';

/**
 * Visual regression baselines. Font rendering differs by OS, so baselines are stored per
 * platform/project; regenerate with `pnpm test:e2e --update-snapshots` after intentional changes.
 */
test.use({ reducedMotion: 'reduce' });

for (const template of TEMPLATES) {
  for (const sample of ['en-classic', 'ar-classic', 'en-minimal'] as const) {
    test(`${template} / ${sample}`, async ({ page }) => {
      await page.goto(previewUrl(template, sample), { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      // Make lazy images load so full-page captures are complete and stable.
      await page.evaluate(async () => {
        for (const img of Array.from(document.images)) img.loading = 'eager';
        await Promise.all(
          Array.from(document.images).map((img) => img.decode().catch(() => undefined)),
        );
      });
      await expect(page).toHaveScreenshot(`${template}-${sample}.png`, {
        fullPage: true,
        mask: [page.getByRole('timer')],
      });
    });
  }
}
