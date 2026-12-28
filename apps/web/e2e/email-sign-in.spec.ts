import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { blockPaymentProviders, emailedCode } from './checkout';
import { hasHorizontalOverflow } from './helpers';

/** Signing in with a code sent by email. Resend is a local stand-in (e2e/mocks). */
const address = (name: string) =>
  `${name}-${String(Date.now())}-${String(test.info().workerIndex)}@example.com`;

// Codes are limited per visitor; every test is a different one.
test.beforeEach(async ({ context }) => {
  const part = () => String(Math.floor(Math.random() * 254) + 1);
  await context.setExtraHTTPHeaders({ 'x-forwarded-for': `10.${part()}.${part()}.${part()}` });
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
