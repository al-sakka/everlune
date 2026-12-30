import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { type Browser, expect, type Page, test } from '@playwright/test';
import { inbox, signIn } from './checkout';
import { APPROVER } from './providers';

/*
 * InstaPay: the customer says they sent the money, and only the owner's approval opens the editor.
 */

/** Asks the Google stand-in for this account, instead of a new one. */
const useAccount = (page: Page, email: string) =>
  page.route('**/auth/google?*', async (route) => {
    const response = await route.fetch({ maxRedirects: 0 });
    const headers = response.headers();
    headers['location'] = `${headers['location'] ?? ''}&as=${encodeURIComponent(email)}`;
    await route.fulfill({ response, headers });
  });

const signInAsOwner = async (browser: Browser, baseURL: string | undefined) => {
  const context = await browser.newContext({ ...(baseURL ? { baseURL } : {}) });
  const page = await context.newPage();
  await useAccount(page, APPROVER);
  await page.goto('/account/payments');
  await page.getByRole('link', { name: 'Continue with Google' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'InstaPay payments' })).toBeVisible();
  return page;
};

const pay = (page: Page) => page.getByRole('region', { name: 'Pay', exact: true });

const say = async (page: Page, name: string) => {
  await page.getByLabel(/name on the account/).fill(name);
  await page.getByRole('button', { name: 'I have sent 199 EGP' }).click();
};

test('an InstaPay transfer opens the editor once the owner approves it', async ({
  page,
  browser,
  baseURL,
  request,
}) => {
  const email = await signIn(page);
  await page.getByRole('radio', { name: 'InstaPay' }).check();
  await expect(page.getByRole('img', { name: /InstaPay QR code/ })).toBeVisible();

  // A name is needed to find the transfer in the bank account.
  await say(page, ' ');
  await expect(pay(page).getByRole('alert')).toContainText('Enter the name');
  const sender = `Nour ${email.slice(4, 12)}`;
  await say(page, sender);
  await expect(page.getByText(/We are checking your transfer of 199 EGP/)).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'We are checking' })).toBeFocused();
  await expect(page.getByRole('button', { name: 'Have a referral code?' })).toBeDisabled();

  // It is still being checked after a reload, and nothing is unlocked.
  await page.reload();
  await expect(page.getByText(/We are checking your transfer/)).toBeVisible();
  await expect(page.getByRole('radio')).toHaveCount(0);
  await page.goto('/account/payments');
  await expect(page.getByRole('heading', { name: 'InstaPay payments' })).toHaveCount(0);
  await page.goto('/checkout');

  // Everlune is told, and the owner answers "not received" first.
  await expect
    .poll(async () => (await inbox(request, 'info@everlune.me')).map(({ subject }) => subject))
    .toContain(`InstaPay: check 199 EGP from ${sender}`);
  const owner = await signInAsOwner(browser, baseURL);
  const item = owner.getByRole('listitem').filter({ hasText: sender });
  await expect(item).toContainText(email);
  await item.getByRole('button', { name: /^Not received/ }).click();
  await expect(item.getByRole('button', { name: /^It arrived/ })).toBeVisible();
  await expect(pay(page).getByRole('alert')).toContainText('could not find', { timeout: 15_000 });

  // Told again, then approved: the customer's open page moves on by itself.
  await say(page, sender);
  await expect(page.getByText(/We are checking your transfer/)).toBeVisible();
  await owner.reload();
  await item.getByRole('button', { name: `Approve 199 EGP from ${sender}` }).click();
  await expect(item).toContainText('Approved');
  await page.waitForURL(/\/create\/[a-z0-9]+$/, { timeout: 20_000 });
  await expect(page.getByRole('heading', { level: 1, name: 'The couple' })).toBeVisible();
  await expect
    .poll(async () => (await inbox(request, email)).map(({ subject }) => subject))
    .toEqual(
      expect.arrayContaining(['Your payment has arrived', 'We could not find your transfer']),
    );
  await owner.context().close();
});

test('someone who has not sent it yet can go back and pay by card', async ({ page }) => {
  await signIn(page);
  await page.getByRole('radio', { name: 'InstaPay' }).check();
  await say(page, 'Layla Haddad');
  await page.getByRole('button', { name: 'I have not sent it yet' }).click();
  await expect(page.getByRole('button', { name: 'I have sent 199 EGP' })).toBeVisible();
  await page.getByRole('radio', { name: 'Card' }).check();
  await expect(page.getByRole('img', { name: /InstaPay QR code/ })).toHaveCount(0);
});

test('without cards, the card option is locked and InstaPay can be left again', async ({
  page,
}) => {
  await useAccount(page, `e2e-no-cards-${randomUUID().slice(0, 8)}@example.com`);
  await page.setViewportSize({ width: 320, height: 640 });
  await signIn(page);
  const card = page.getByRole('button', { name: 'Card Not available right now' });
  const instapay = page.getByRole('button', { name: 'Pay 199 EGP with InstaPay' });
  await expect(card).toBeDisabled();
  await instapay.click();
  await expect(page.getByRole('img', { name: /InstaPay QR code/ })).toBeVisible();
  await expect(card).toHaveCount(0);
  // Opening the steps scrolls to them, but not so far that the header covers the way back.
  const back = page.getByRole('button', { name: 'Back to payment options' });
  const header = await page.getByRole('banner').boundingBox();
  await expect
    .poll(async () => (await back.boundingBox())?.y)
    .toBeGreaterThanOrEqual(header?.height ?? 0);
  await page.getByLabel(/name on the account/).fill('Layla Haddad');

  await back.click();
  await expect(card).toBeVisible();
  await expect(instapay).toBeFocused();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  // The name is kept for whoever comes back.
  await instapay.click();
  await expect(page.getByLabel(/name on the account/)).toHaveValue('Layla Haddad');
});

test('the InstaPay steps fit the narrowest phones', async ({ page, isMobile }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await signIn(page);
  await page.getByRole('radio', { name: 'InstaPay' }).check();
  await expect(page.getByRole('img', { name: /InstaPay QR code/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open InstaPay' })).toHaveCount(isMobile ? 1 : 0);
  await expect(page.getByText('Scan this code or open InstaPay')).toBeVisible({
    visible: isMobile,
  });
  // Not `innerWidth`: a phone's grows with the page, and would hide the overflow.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('visitors to the owner’s list are asked to sign in', async ({ page }) => {
  await page.goto('/account/payments');
  await expect(page).toHaveURL(/\/sign-in\?next=/);
});
