import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { previewUrl, TEMPLATES } from './helpers';

// Audited with motion enabled, as most guests see the page: motion must never reduce contrast.

const SAMPLES_TO_AUDIT = ['en-classic', 'ar-classic', 'en-minimal', 'en-gallery'] as const;

for (const template of TEMPLATES) {
  for (const sample of SAMPLES_TO_AUDIT) {
    test(`${template} / ${sample} has no WCAG 2.1 AA violations`, async ({ page }) => {
      await page.goto(previewUrl(template, sample));
      await page.evaluate(() => document.fonts.ready);
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      const summary = results.violations.map(
        (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
      );
      expect(summary).toEqual([]);
    });
  }
}

test('keyboard users can reach every action', async ({ page }) => {
  await page.goto('/i/layla-and-omar');
  const actions = page.locator('[data-template] :is(a, button):visible');
  // The music button joins once the page is interactive.
  await expect(page.locator('[data-template] [data-music]')).toBeVisible();
  const total = await actions.count();
  expect(total).toBeGreaterThan(1);
  const reached = new Set<string>();
  for (let i = 0; i < total; i++) {
    await page.keyboard.press('Tab');
    reached.add(await page.evaluate(() => document.activeElement?.textContent.trim() ?? ''));
  }
  expect(reached.size).toBe(total);
  // The reply comes before the link that closes the page.
  const names = [...reached];
  expect(names).toContain('Reply now');
  expect(names.indexOf('Reply now')).toBeLessThan(names.indexOf('Make your invitation'));
});
