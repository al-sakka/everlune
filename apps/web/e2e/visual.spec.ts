import { expect, test } from '@playwright/test';
import { previewUrl } from './helpers';

/**
 * Visual regression baselines. Font rendering differs by OS, so baselines are stored per
 * platform/project; regenerate with `pnpm test:e2e --update-snapshots` after intentional changes.
 *
 * Floral only: full-page baselines are large (about 50 MB for the other six designs), so those
 * are not kept in the repository. Every other suite covers all the designs.
 */
const VISUAL_TEMPLATES = ['floral'] as const;

test.use({ reducedMotion: 'reduce' });

for (const template of VISUAL_TEMPLATES) {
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
