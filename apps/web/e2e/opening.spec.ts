import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { previewUrl, TEMPLATES, trackErrors } from './helpers';

/**
 * Each template's first-visit opening (Floral's wax-sealed envelope, Pearl's shell…) hides the page until the guest opens it,
 * then the page is revealed and the visit remembered. Returning guests (the default storage
 * state, see playwright.config.ts) go straight to the invitation, with a music toggle.
 */

const envelope = (page: Page) => page.getByRole('dialog');
const openButton = (page: Page, name = 'Open the invitation') => page.getByRole('button', { name });

test.describe('first visit', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('the envelope hides the page until opened, then is remembered', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto(previewUrl('floral', 'en-classic'));
    await expect(envelope(page)).toBeVisible();
    await expect(envelope(page)).toHaveAccessibleName('You’re invited');
    await expect(page.locator('.sw-world')).toBeHidden();
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe(
      'hidden',
    );

    // Keyboard: focus starts on the dialog; Enter opens it.
    await expect(envelope(page)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(envelope(page)).toBeHidden({ timeout: 6000 });
    await expect(page.locator('.sw-world')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const opened = await page.evaluate(() =>
      Object.keys(localStorage).filter((key) => key.startsWith('everlune:opened:')),
    );
    expect(opened).toEqual(['everlune:opened:layla-and-omar']);

    await page.reload();
    await expect(page.locator('.sw-world')).toBeVisible();
    await expect(envelope(page)).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.hasAttribute('data-envelope'))).toBe(
      false,
    );
    expect(errors).toEqual([]);
  });

  test('a tap opens it too', async ({ page }) => {
    await page.goto(previewUrl('floral', 'en-classic'));
    // The envelope floats gently, so it is never "stable" for Playwright's actionability check.
    await openButton(page).click({ force: true });
    await expect(envelope(page)).toBeHidden({ timeout: 6000 });
    await expect(page.locator('.sw-world')).toBeVisible();
  });

  test('greets the guest by name, as plain text', async ({ page }) => {
    await page.goto(`${previewUrl('floral', 'en-classic')}?to=Sara`);
    await expect(envelope(page)).toHaveAccessibleName('Dear Sara');

    await page.goto(
      `${previewUrl('floral', 'en-classic')}?to=${encodeURIComponent('<img src=x>')}`,
    );
    await expect(envelope(page)).toHaveAccessibleName('Dear <img src=x>');
    await expect(envelope(page).locator('img')).toHaveCount(0);
  });

  test('speaks the invitation language', async ({ page }) => {
    await page.goto(previewUrl('floral', 'ar-classic'));
    await expect(envelope(page)).toHaveAccessibleName('يسعدنا حضوركم زفافنا');
    await expect(openButton(page, 'افتح الدعوة')).toBeVisible();
  });

  test('has no WCAG 2.1 AA violations', async ({ page }) => {
    await page.goto(previewUrl('floral', 'en-classic'));
    await expect(envelope(page)).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    // Let the entrance animations finish so contrast is measured on the settled envelope.
    await page.waitForTimeout(2000);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });

  for (const template of TEMPLATES.filter((id) => id !== 'floral')) {
    test(`${template}: opens on a tap, greets the guest and is remembered`, async ({ page }) => {
      const errors = trackErrors(page);
      await page.goto(`${previewUrl(template, 'en-classic')}?to=${encodeURIComponent('<b>Sara')}`);
      await expect(envelope(page)).toHaveAccessibleName('Dear <b>Sara');
      await expect(envelope(page)).toBeFocused();
      await expect(page.locator('.sw-world')).toBeHidden();
      await openButton(page).click({ force: true });
      await expect(envelope(page)).toHaveCount(0, { timeout: 8000 });
      await expect(page.locator('.sw-world')).toBeVisible();
      await page.reload();
      await expect(page.locator('.sw-world')).toBeVisible();
      await expect(envelope(page)).toHaveCount(0);
      expect(errors).toEqual([]);
    });

    test(`${template}: the opening is accessible in Arabic, light and dark`, async ({ page }) => {
      for (const mood of ['', '/dark']) {
        await page.goto(`${previewUrl(template, 'ar-classic')}${mood}?envelope`);
        await expect(envelope(page)).toHaveAccessibleName('يسعدنا حضوركم زفافنا');
        await expect(openButton(page, 'افتح الدعوة')).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(2000);
        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();
        expect(results.violations.map((v) => v.id)).toEqual([]);
      }
    });
  }

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('there is no envelope', async ({ page }) => {
      await page.goto(previewUrl('floral', 'en-classic'));
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(envelope(page)).toHaveCount(0);
    });
  });
});

test('returning guests go straight in, with a music toggle', async ({ page }) => {
  await page.goto(previewUrl('floral', 'en-classic'));
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(envelope(page)).toHaveCount(0);

  const toggle = page.getByRole('button', { name: /music/i });
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(toggle).toHaveAccessibleName('Pause music');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate(() => localStorage.getItem('everlune:music'))).toBe('off');
});

test.describe('template example', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('opens with the envelope on every load, reloads included', async ({ page }) => {
    await page.goto('/showcase/floral');
    await expect(envelope(page)).toBeVisible();
    await openButton(page).click({ force: true });
    await expect(envelope(page)).toBeHidden({ timeout: 6000 });

    await page.reload();
    await expect(envelope(page)).toBeVisible();
    const next = await page.context().newPage();
    await next.goto('/showcase/floral-dark');
    await expect(envelope(next)).toBeVisible();

    // Real invitations still show it once per device.
    await page.goto(previewUrl('floral', 'en-classic'));
    await expect(envelope(page)).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(envelope(page)).toHaveCount(0, { timeout: 8000 });
    await page.reload();
    await expect(page.locator('.sw-world')).toBeVisible();
    await expect(envelope(page)).toHaveCount(0);
  });

  test('opens with the envelope when arriving from the homepage', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/');
    // A client-side navigation: the island, not the inline script, seals the page.
    await page.getByRole('link', { name: 'Open a sample invitation' }).click();
    await expect(page).toHaveURL(/\/showcase\/floral$/);
    await expect(envelope(page)).toBeVisible();
    await expect(page.locator('.sw-world')).toBeHidden();
    await openButton(page).click({ force: true });
    await expect(envelope(page)).toBeHidden({ timeout: 6000 });
    await expect(page.locator('.sw-world')).toBeVisible();
    expect(errors).toEqual([]);
  });

  for (const template of TEMPLATES) {
    test(`${template}: leaving before it is opened leaves the homepage free to scroll`, async ({
      page,
    }) => {
      const example = page.locator(`#templates a[href$="/showcase/${template}"]`);
      const scrolls = async () => {
        await expect(page.locator('#templates')).toBeVisible();
        await expect(page.locator('html')).not.toHaveAttribute('data-envelope');
        await expect(page.locator('html')).not.toHaveCSS('overflow-y', 'hidden');
      };
      await page.goto('/');
      await example.click();
      await expect(envelope(page)).toBeVisible();
      await page.goBack();
      await scrolls();

      // Halfway through the opening, and by the site's own way home.
      await example.click();
      await expect(envelope(page)).toBeVisible();
      await openButton(page).click({ force: true });
      await page.getByRole('link', { name: 'Everlune home' }).dispatchEvent('click');
      await expect(page).toHaveURL(/\/$/);
      await scrolls();

      // It is sealed again on the next visit.
      await example.click();
      await expect(envelope(page)).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('data-envelope', 'on');
    });
  }
});
