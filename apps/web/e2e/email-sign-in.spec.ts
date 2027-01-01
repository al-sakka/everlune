import AxeBuilder from '@axe-core/playwright';
import { type APIRequestContext, expect, type Page, test } from '@playwright/test';
import { blockPaymentProviders, emailedCode, inbox, signIn } from './checkout';
import { hasHorizontalOverflow } from './helpers';

/** Signing in with a code sent by email. Resend is a local stand-in (e2e/mocks). */
const address = (name: string) =>
  `${name}-${String(Date.now())}-${String(test.info().workerIndex)}@example.com`;

// Codes are limited per visitor; every test is a different one.
const visitor = () => {
  const part = () => String(Math.floor(Math.random() * 254) + 1);
  return { 'x-forwarded-for': `10.${part()}.${part()}.${part()}` };
};
test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders(visitor());
});

test('a visitor signs in with a code from their inbox', async ({ page, request }) => {
  await blockPaymentProviders(page);
  const email = address('layla');
  await page.goto('/sign-in?next=/checkout');
  await expect(page.getByRole('link', { name: 'Continue with Google' })).toBeVisible();
  await page.getByLabel('Email address').fill(` ${email.toUpperCase()}`);
  await page.getByRole('button', { name: 'Email me a code' }).click();

  const code = page.getByLabel('Your six-digit code');
  await expect(code).toBeFocused();
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.getByRole('button', { name: /^Send a new code in \d+ s$/ })).toBeDisabled();
  await expect(page).toHaveTitle(/./); // Next.js swaps it while the page refreshes
  const audit = await new AxeBuilder({ page }).analyze();
  expect(audit.violations.map((v) => v.id)).toEqual([]);
  expect(await hasHorizontalOverflow(page)).toBe(false);

  const right = await emailedCode(request, email);
  // Sent too early: what they typed is still there to finish.
  await code.fill(right.slice(0, 4));
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByText('Enter the six digits from the email.')).toBeVisible();
  await expect(code).toHaveValue(right.slice(0, 4));
  await expect(code).toBeFocused();
  await code.fill(right === '000000' ? '111111' : '000000');
  await expect(page.getByText('That code is not right.', { exact: false })).toBeVisible();
  await expect(code).toBeFocused();
  await expect(code).toHaveValue('');
  await expect(page.getByRole('button', { name: /^Send a new code in \d+ s$/ })).toBeDisabled();

  // Back from the inbox, on a phone that reloaded the page: still waiting for the same code.
  await page.reload();
  await expect(page.getByText(email)).toBeVisible();
  await code.fill(`${right.slice(0, 3)} ${right.slice(3)}`); // pasted with a space
  // The last digit sends it. They see that they are in, then move on.
  await expect(page.getByRole('heading', { name: 'You’re in' })).toBeVisible();
  await expect(code).toHaveValue(right);
  await page.waitForURL(/\/checkout$/);
  await expect(page.getByText(`Signed in as ${email}`)).toBeVisible();
});

test('a new code replaces the old one, and another way in is a tap away', async ({
  page,
  request,
}) => {
  const email = address('omar');
  await page.goto('/sign-in?next=/account');
  await page.getByLabel('Email address').fill(email);
  await page.getByRole('button', { name: 'Email me a code' }).click();
  await expect(page.getByLabel('Your six-digit code')).toBeVisible();
  const first = await emailedCode(request, email);
  await page.reload();
  await page.getByRole('button', { name: 'Send a new code' }).click();
  await expect(page.getByText('We sent a new code to')).toBeVisible();
  const second = await emailedCode(request, email);
  if (first !== second) {
    await page.getByLabel('Your six-digit code').fill(first);
    await expect(page.getByText('That code is not right.', { exact: false })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Use a different email' }).click();
  await expect(page.getByRole('link', { name: 'Continue with Google' })).toBeVisible();
  await expect(page.getByLabel('Email address')).toHaveValue(email);
  await expect(page.getByLabel('Email address')).toBeFocused();

  await page.getByLabel('Email address').fill(`refused-${email}`);
  await page.getByRole('button', { name: 'Email me a code' }).click();
  await expect(
    page.getByText('We could not send the email just now.', { exact: false }),
  ).toBeVisible();
  await expect(page.getByLabel('Email address')).toHaveValue(`refused-${email}`);
});

/** Asks for a code, enters it, and waits to be let in. */
const signInByCode = async (
  page: Page,
  request: APIRequestContext,
  { email, remember }: { email: string; remember: boolean },
) => {
  await page.goto('/sign-in?next=/account');
  await page.getByLabel('Email address').fill(email);
  const box = page.getByRole('checkbox', { name: /Remember this device/ });
  await expect(box).not.toBeChecked();
  if (remember) await box.check();
  await page.getByRole('button', { name: 'Email me a code' }).click();
  await expect(page.getByLabel('Your six-digit code')).toBeVisible();
  // The choice outlives a reload on the way back from the inbox.
  await page.reload();
  await page.getByLabel('Your six-digit code').fill(await emailedCode(request, email));
  await page.waitForURL((url) => url.pathname === '/account');
};

const signOut = async (page: Page, name: string) => {
  await page.getByRole('button', { name, exact: true }).click();
  await page.waitForURL((url) => url.pathname === '/create');
};

const submitAddress = async (page: Page, email: string) => {
  await page.goto('/sign-in?next=/account');
  await page.getByLabel('Email address').fill(email);
  await page.getByRole('button', { name: 'Email me a code' }).click();
};

test('a remembered device needs no code, and nothing else does without one', async ({
  page,
  request,
  browser,
}) => {
  test.setTimeout(90_000);
  const email = address('noura');
  await signInByCode(page, request, { email, remember: true });
  await expect(
    page.getByText(/^You can sign in on this device without a code until /),
  ).toBeVisible();
  const audit = await new AxeBuilder({ page }).analyze();
  expect(audit.violations.map((v) => v.id)).toEqual([]);
  expect(await hasHorizontalOverflow(page)).toBe(false);

  await signOut(page, 'Sign out');
  await submitAddress(page, email.toUpperCase());
  await expect(page.getByRole('heading', { name: 'You’re in' })).toBeVisible();
  await page.waitForURL((url) => url.pathname === '/account');

  // Another browser with the same address, and this one with another address, wait for a code.
  const stranger = await browser.newContext({ extraHTTPHeaders: visitor() });
  const elsewhere = await stranger.newPage();
  await submitAddress(elsewhere, email);
  await expect(elsewhere.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  await elsewhere.goto('/account');
  await elsewhere.waitForURL((url) => url.pathname === '/sign-in');
  await stranger.close();
  await signOut(page, 'Sign out');
  await submitAddress(page, address('other'));
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  await page.getByRole('button', { name: 'Use a different email' }).click();

  // Forgotten, it asks for a code like any other.
  await page.getByLabel('Email address').fill(email);
  await page.getByRole('button', { name: 'Email me a code' }).click();
  await page.waitForURL((url) => url.pathname === '/account');
  await signOut(page, 'Sign out and forget this device');
  await submitAddress(page, email);
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
});

test('signing out everywhere ends the other devices too', async ({ page, request, browser }) => {
  test.setTimeout(90_000);
  const email = address('khalid');
  await signInByCode(page, request, { email, remember: false });
  await expect(page.getByText(/^You can sign in on this device without a code/)).toHaveCount(0);
  const other = await browser.newContext({ extraHTTPHeaders: visitor() });
  const phone = await other.newPage();
  await signInByCode(phone, request, { email, remember: true });

  await signOut(page, 'Sign out everywhere');
  await phone.goto('/account');
  await phone.waitForURL((url) => url.pathname === '/sign-in');
  await submitAddress(phone, email);
  await expect(phone.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  await other.close();
});

test('a first sign-in is welcomed by email, once', async ({ page, request }) => {
  test.setTimeout(90_000);
  const welcomes = async (email: string) =>
    (await inbox(request, email)).filter(({ subject }) => /you are invited$/i.test(subject));

  const email = address('mariam');
  await page.goto('/create?template=pearl&mode=dark');
  await expect.poll(() => page.evaluate(() => document.cookie)).toContain('everlune-look=pearl');
  await signInByCode(page, request, { email, remember: false });
  await expect.poll(async () => (await welcomes(email)).length).toBe(1);
  const [welcome] = await welcomes(email);
  expect(welcome?.html).toContain('hero-pearl.jpg');
  for (const [, path] of welcome?.html.matchAll(/src="https:\/\/everlune\.me([^"]+)"/g) ?? []) {
    expect((await request.get(path!)).status(), path).toBe(200);
  }
  for (const [, path] of welcome?.html.matchAll(/href="https:\/\/everlune\.me(\/[^"]+)"/g) ?? []) {
    expect((await request.get(path!.replaceAll('&amp;', '&'))).status(), path).toBe(200);
  }

  await signOut(page, 'Sign out');
  await signInByCode(page, request, { email, remember: false });
  await signOut(page, 'Sign out');
  // Google's welcome comes after the second code sign-in, which by then would have sent its own.
  const google = await signIn(page);
  await expect.poll(async () => (await welcomes(google)).length).toBe(1);
  expect(await welcomes(email)).toHaveLength(1);
});
