import { writeFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { type APIRequestContext, expect, test, type Page } from '@playwright/test';
import { confirmPayment, signIn, signInAndPay } from './checkout';
import { hasHorizontalOverflow, settleAnimations, trackErrors } from './helpers';

/*
 * The invitation form end to end: a couple signs in with Google, pays, fills in every step and
 * gets a live link that guests can open. Runs against the local platform (SQLite and files under
 * apps/web/.data), with Google and Paymob replaced by local stand-ins (e2e/mocks).
 */

const audit = async (page: Page) => {
  await page.evaluate(() => document.fonts.ready);
  await settleAnimations(page);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    // Paymob's own payment form is a third-party widget.
    .exclude('#paymob-pixel')
    .analyze();
  return results.violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  );
};

const next = (page: Page) => page.getByRole('button', { name: 'Continue' }).click();

const step = (page: Page, title: string) =>
  expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();

/** The site's showcase photos are served from the cloud, not the repo: download one to upload. */
const showcasePhoto = async (request: APIRequestContext, name: string) => {
  const response = await request.get(`/showcase-photos/${name}`);
  expect(response.status(), `/showcase-photos/${name}`).toBe(200);
  const file = test.info().outputPath(name);
  writeFileSync(file, await response.body());
  return file;
};

test('the welcome, sign-in, payment and first step are accessible', async ({ page, request }) => {
  await page.goto('/create');
  expect(await audit(page)).toEqual([]);
  await page.getByRole('link', { name: 'Begin' }).click();
  await page.waitForURL(/\/sign-in/);
  expect(await audit(page)).toEqual([]);
  expect(await hasHorizontalOverflow(page)).toBe(false);

  const email = await signIn(page);
  expect(await audit(page)).toEqual([]);
  expect(await hasHorizontalOverflow(page)).toBe(false);
  await confirmPayment(request, email);
  await page.waitForURL(/\/create\/[a-z0-9]+$/, { timeout: 20_000 });

  await step(page, 'The couple');
  await next(page);
  await expect(page.getByRole('alert').first()).toBeVisible();
  // Continue is blocked and focus lands on the first field that needs attention.
  await step(page, 'The couple');
  await expect(page.getByLabel('Full name').first()).toBeFocused();
  expect(await audit(page)).toEqual([]);
  expect(await hasHorizontalOverflow(page)).toBe(false);
});

test('a couple can create an invitation and publish its link', async ({
  page,
  browser,
  request,
}) => {
  test.setTimeout(120_000);
  await signInAndPay(page, request);
  // From the editor on: Paymob's widget on the payment page is a third party, with its own logs.
  const errors = trackErrors(page);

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
  await page.setInputFiles('#f-hero-photo', await showcasePhoto(request, 'hero.jpg'));
  await page.setInputFiles('#f-couple-bridePhoto', await showcasePhoto(request, 'bride.jpg'));
  await page.setInputFiles('#f-couple-groomPhoto', await showcasePhoto(request, 'groom.jpg'));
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
