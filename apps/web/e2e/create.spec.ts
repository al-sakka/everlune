import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { hasHorizontalOverflow, trackErrors } from './helpers';

/*
 * The invitation form end to end: a couple fills in every step, signs in with an emailed
 * code and gets a live link that guests can open. Runs against the local platform (SQLite and
 * files under apps/web/.data), whose outbox stores sign-in emails instead of sending them.
 */

const PHOTOS = path.resolve('public/showcase-photos');
const OUTBOX = path.resolve(process.env['EVERLUNE_DATA_DIR'] ?? '.data', 'outbox');

const audit = async (page: Page) => {
  await page.evaluate(() => document.fonts.ready);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  return results.violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  );
};

const next = (page: Page) => page.getByRole('button', { name: 'Continue' }).click();

const step = (page: Page, title: string) =>
  expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();

const readCode = async (email: string) => {
  const file = path.join(OUTBOX, `${email}.json`);
  await expect.poll(() => existsSync(file), { timeout: 10_000 }).toBe(true);
  const message = JSON.parse(readFileSync(file, 'utf8')) as { text: string };
  const code = /\b(\d{6})\b/.exec(message.text)?.[1];
  if (!code) throw new Error('No code in the sign-in email');
  return code;
};

test('the welcome screen and first step are accessible', async ({ page }) => {
  await page.goto('/create');
  expect(await audit(page)).toEqual([]);
  await page.getByRole('button', { name: 'Begin' }).click();
  await step(page, 'The couple');
  await next(page);
  await expect(page.getByRole('alert').first()).toBeVisible();
  // Continue is blocked and focus lands on the first field that needs attention.
  await step(page, 'The couple');
  await expect(page.getByLabel('Full name').first()).toBeFocused();
  expect(await audit(page)).toEqual([]);
  expect(await hasHorizontalOverflow(page)).toBe(false);
});

test('a couple can create an invitation and publish its link', async ({ page, browser }) => {
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  const email = `e2e-${String(Date.now())}-${String(test.info().parallelIndex)}@example.com`;

  await page.goto('/create');
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.waitForURL(/\/create\/[a-z0-9]+/);

  await step(page, 'The couple');
  await page.getByLabel('Full name').first().fill('Layla Haddad');
  await page.getByLabel('Full name').nth(1).fill('Omar Khalil');
  await next(page);

  await step(page, 'The day');
  await page.getByLabel('Date').fill('2031-06-12');
  await page.getByLabel('Guests arrive').fill('18:30');
  await page.getByLabel('Venue', { exact: true }).fill('The Pearl Garden');
  await page.getByLabel('Address').fill('Jumeirah Beach Road, Dubai');
  await next(page);

  await step(page, 'Photos');
  await page.setInputFiles('#f-hero-photo', `${PHOTOS}/hero.jpg`);
  await page.setInputFiles('#f-couple-bridePhoto', `${PHOTOS}/bride.jpg`);
  await page.setInputFiles('#f-couple-groomPhoto', `${PHOTOS}/groom.jpg`);
  await expect(page.locator('main img[src^="/media/"]')).toHaveCount(3, { timeout: 30_000 });
  await next(page);

  await step(page, 'Your story');
  await page.getByLabel('Your story').fill('Two children who grew up a few streets apart.');
  await next(page);

  await step(page, 'Details');
  await next(page);

  await step(page, 'RSVP & farewell');
  await page.getByLabel('WhatsApp number').fill('050 123 4567');
  await next(page);

  await step(page, 'The look');
  await page.getByRole('button', { name: 'Review', exact: true }).click();

  await step(page, 'Review & publish');
  await expect(page.locator('#f-slug')).not.toHaveValue('', { timeout: 10_000 });
  expect(await page.locator('#f-slug').inputValue()).toMatch(/^layla-and-omar/);
  // Projects run in parallel with the same names, so each picks its own link.
  const slug = `e2e-${String(Date.now())}-${String(test.info().parallelIndex)}`;
  await page.locator('#f-slug').fill(slug);
  await expect(page.getByText('This link is available.')).toBeVisible({ timeout: 10_000 });

  await page.getByRole('button', { name: 'Publish invitation' }).click();
  await page.getByLabel('Your email').fill(email);
  await page.getByRole('button', { name: 'Email me a code' }).click();
  await page.getByLabel(/Enter the code/).fill(await readCode(email));
  await page.getByRole('button', { name: 'Continue' }).click();

  // Signing in publishes straight away and keeps the couple on the success screen.
  await expect(page.getByRole('heading', { name: 'Your invitation is live' })).toBeVisible({
    timeout: 20_000,
  });
  const link = page.getByRole('link', { name: 'Open invitation' });
  await expect(link).toHaveAttribute('href', new RegExp(`/i/${slug}$`));
  const href = await link.getAttribute('href');
  if (!href) throw new Error('No invitation link');

  const guest = await browser.newContext();
  const response = await (await guest.newPage()).goto(href);
  expect(response?.status()).toBe(200);
  expect(await response?.text()).toContain('Layla');
  await guest.close();

  await page.goto('/account');
  await expect(page.getByText('Live').first()).toBeVisible();
  expect(errors).toEqual([]);
});
