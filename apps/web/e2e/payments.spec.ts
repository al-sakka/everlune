import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { expect, test } from '@playwright/test';
import { intentionFor, paymobNotification, signIn } from './checkout';

/*
 * The paywall: the editor opens only after Paymob confirms the payment to the server, with a
 * valid signature and the exact price. Nothing the browser does can unlock it.
 */

test('signed-out visitors are sent to sign in first', async ({ page, request }) => {
  await page.goto('/checkout');
  await expect(page).toHaveURL(/\/sign-in\?next=(%2F|\/)checkout$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in to begin' })).toBeVisible();
  await page.goto('/account');
  await expect(page).toHaveURL(/\/sign-in\?next=(%2F|\/)account$/);
  // Foreign destinations after sign-in are ignored.
  await page.goto('/sign-in?next=https://evil.example');
  await expect(page.getByRole('link', { name: 'Continue with Google' })).toHaveAttribute(
    'href',
    '/auth/google?next=%2Fcheckout',
  );
  expect((await request.get('/api/checkout/status?order=abc')).status()).toBe(401);
});

test('the invitation stays locked until a genuine payment is confirmed', async ({
  page,
  request,
}) => {
  const email = await signIn(page);
  const intention = await intentionFor(request, email);
  expect(intention).toMatchObject({ amount: 19900, currency: 'EGP' });

  // Reloading the payment page resumes the same payment instead of starting another.
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Payment' })).toBeVisible();
  expect((await intentionFor(request, email)).intention_order_id).toBe(
    intention.intention_order_id,
  );

  // Unsigned, wrongly signed and tampered notifications are refused.
  const genuine = paymobNotification(intention);
  expect((await request.post('/api/payments/paymob', { data: genuine.body })).status()).toBe(401);
  expect(
    (
      await request.post(`/api/payments/paymob?hmac=${'0'.repeat(128)}`, { data: genuine.body })
    ).status(),
  ).toBe(401);
  const tampered = { ...genuine.body, obj: { ...genuine.body.obj, amount_cents: 100 } };
  expect(
    (await request.post(`/api/payments/paymob?hmac=${genuine.hmac}`, { data: tampered })).status(),
  ).toBe(401);

  // Correctly signed, but for less than the price, or declined: still locked.
  const cheap = paymobNotification(intention, { amount_cents: 100 });
  const cheapResponse = await request.post(`/api/payments/paymob?hmac=${cheap.hmac}`, {
    data: cheap.body,
  });
  expect(await cheapResponse.json()).toMatchObject({ outcome: 'mismatch' });
  const declined = paymobNotification(intention, { success: false });
  const declinedResponse = await request.post(`/api/payments/paymob?hmac=${declined.hmac}`, {
    data: declined.body,
  });
  expect(await declinedResponse.json()).toMatchObject({ outcome: 'not-paid' });
  await expect(page).toHaveURL(/\/checkout$/);

  // The genuine payment unlocks it, and the waiting page moves on to the editor by itself.
  const paid = await request.post(`/api/payments/paymob?hmac=${genuine.hmac}`, {
    data: genuine.body,
  });
  expect(await paid.json()).toMatchObject({ outcome: 'paid' });
  await page.waitForURL(/\/create\/[a-z0-9]+$/, { timeout: 20_000 });
  await expect(page.getByRole('heading', { level: 1, name: 'The couple' })).toBeVisible();

  // Paymob retries notifications: a repeat changes nothing.
  const again = await request.post(`/api/payments/paymob?hmac=${genuine.hmac}`, {
    data: genuine.body,
  });
  expect(await again.json()).toMatchObject({ outcome: 'paid' });
  await page.goto('/account');
  await expect(page.getByRole('link', { name: 'Edit' })).toHaveCount(1);
});

/** The invitation an order is for, read from the local server's database. */
const invitationOf = (orderId: string) => {
  const file = path.resolve(process.env['EVERLUNE_DATA_DIR'] ?? '.data', 'everlune.sqlite');
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const row = db.prepare('SELECT invitation_id FROM orders WHERE id = ?').get(orderId) as
      { invitation_id: string } | undefined;
    if (!row) throw new Error('Order not found');
    return row.invitation_id;
  } finally {
    db.close();
  }
};

test('an unpaid invitation sends its owner back to the payment', async ({ page, request }) => {
  const email = await signIn(page);
  const intention = await intentionFor(request, email);
  const status = await page.request.get(
    `/api/checkout/status?order=${intention.special_reference}`,
  );
  expect(await status.json()).toEqual({ status: 'pending' });

  // The editor, uploads and publishing all refuse an unpaid invitation.
  const id = invitationOf(intention.special_reference);
  await page.goto(`/create/${id}`);
  await expect(page).toHaveURL(/\/checkout$/);
  const upload = await page.request.post('/api/uploads', {
    multipart: {
      invitation: id,
      file: { name: 'a.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('x') },
    },
  });
  expect(upload.status()).toBe(403);

  // Someone else's (or a made-up) invitation is simply not found.
  const missing = await page.goto('/create/abcdefgh12345678');
  expect(missing?.status()).toBe(404);
});

/** Adds a referral code to the local server's database (as `pnpm referrals add --local` would). */
const addReferral = (percent: number, uses: number | null = null) => {
  const code = `E2E-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const file = path.resolve(process.env['EVERLUNE_DATA_DIR'] ?? '.data', 'everlune.sqlite');
  const db = new DatabaseSync(file);
  try {
    // The server may be writing at the same moment: wait for it.
    db.exec('PRAGMA busy_timeout = 5000');
    db.prepare(
      'INSERT INTO referral_codes (code, discount_percent, name, uses_left, created_at) VALUES (?, ?, ?, ?, ?)',
    ).run(code, percent, 'E2E planner', uses, Date.now());
  } finally {
    db.close();
  }
  return code;
};

test('a referral code lowers the price that Paymob is asked to charge', async ({
  page,
  request,
}) => {
  // After signing in: the server creates the referral table on its first request.
  const email = await signIn(page);
  const code = addReferral(10);
  await expect(page.getByText('199 EGP').last()).toBeVisible();

  await page.getByRole('button', { name: 'Have a referral code?' }).click();
  await page.getByLabel('Referral code').fill('NOT-A-CODE');
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.locator('form').getByRole('alert')).toHaveText(
    'That code is not valid. Check it and try again.',
  );

  await page.getByLabel('Referral code').fill(code.toLowerCase());
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByText(`Referral code ${code} (10% off)`)).toBeVisible();
  await expect(page.getByText('179.10 EGP')).toBeVisible();
  await expect.poll(async () => (await intentionFor(request, email)).amount).toBe(17910);

  // Removing the code goes back to the full price.
  await page.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByRole('button', { name: 'Have a referral code?' })).toBeVisible();
  await expect(page.getByText('179.10 EGP')).toHaveCount(0);
});

test('a link’s code is applied on its own, until the customer removes it', async ({
  page,
  request,
}) => {
  await page.goto('/?utm_source=guest&ref=GUEST10');
  await expect(page.getByText(/Guests get 10% off/)).toBeVisible();
  const email = await signIn(page);
  await expect(page.getByText('Referral code GUEST10 (10% off)')).toBeVisible();
  const intention = await intentionFor(request, email);
  expect(intention.amount).toBe(17910);
  const db = new DatabaseSync(
    path.resolve(process.env['EVERLUNE_DATA_DIR'] ?? '.data', 'everlune.sqlite'),
  );
  try {
    db.exec('PRAGMA busy_timeout = 5000');
    const row = db
      .prepare('SELECT source FROM orders WHERE id = ?')
      .get(intention.special_reference);
    expect(row?.['source']).toBe('guest');
  } finally {
    db.close();
  }
  await page.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByRole('button', { name: 'Have a referral code?' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Have a referral code?' })).toBeEnabled();
});

test('a free code in a link never creates an invitation by itself', async ({ page }) => {
  await page.goto('/');
  const code = addReferral(100);
  await page.goto(`/?ref=${code}`);
  await signIn(page);
  await expect(page.getByRole('button', { name: 'Have a referral code?' })).toBeEnabled();
  await expect(page.getByText(/Your code covers the full price/)).toHaveCount(0);
});

test('a 100% referral code skips the payment entirely', async ({ page }) => {
  await signIn(page);
  const code = addReferral(100);
  await page.getByRole('button', { name: 'Have a referral code?' }).click();
  await page.getByLabel('Referral code').fill(code);
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByText(/Your code covers the full price/)).toBeVisible();
  await expect(page.getByText('0 EGP', { exact: true })).toBeVisible();
  await expect(page.locator('#paymob-pixel')).toHaveCount(0);
  await page.getByRole('link', { name: 'Create my invitation' }).click();
  await page.waitForURL(/\/create\/[a-z0-9]+$/);
  await expect(page.getByRole('heading', { level: 1, name: 'The couple' })).toBeVisible();
});

test('a code with one use works once', async ({ page, browser }) => {
  await signIn(page);
  const code = addReferral(100, 1);
  await page.getByRole('button', { name: 'Have a referral code?' }).click();
  await page.getByLabel('Referral code').fill(code);
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByText(/Your code covers the full price/)).toBeVisible();

  const other = await browser.newContext();
  const second = await other.newPage();
  await signIn(second);
  await second.getByRole('button', { name: 'Have a referral code?' }).click();
  await second.getByLabel('Referral code').fill(code);
  await second.getByRole('button', { name: 'Apply' }).click();
  await expect(second.locator('form').getByRole('alert')).toHaveText(
    'That code has already been used as many times as it allows.',
  );
  await other.close();
});

test('a failed checkout request shows an error and can be retried', async ({ page }) => {
  // The checkout's server action is a POST to the page itself; make it fail while `failing`.
  let failing = true;
  await page.route(/\/checkout$/, (route) =>
    failing && route.request().method() === 'POST'
      ? route.fulfill({ status: 500, contentType: 'text/plain', body: 'Internal Server Error' })
      : route.fallback(),
  );
  await signIn(page);
  const code = addReferral(100);

  // Opening the payment fails: the customer is told, and "Try again" recovers.
  const pay = page.getByRole('region', { name: 'Pay', exact: true });
  await expect(pay.getByRole('alert')).toContainText('try again');
  const toggle = page.getByRole('button', { name: 'Have a referral code?' });
  await expect(toggle).toBeDisabled();
  failing = false;
  await pay.getByRole('button', { name: 'Try again' }).click();
  await expect(toggle).toBeEnabled();
  await expect(pay.getByRole('alert')).toHaveCount(0);

  // Applying a code fails: the typed code stays, and applying it again works.
  await toggle.click();
  await page.getByLabel('Referral code').fill(code);
  failing = true;
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.locator('form').getByRole('alert')).toContainText('try again');
  await expect(page.getByLabel('Referral code')).toHaveValue(code);
  failing = false;
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByText(`Referral code ${code} (100% off)`)).toBeVisible();
});

test('a visit keeps a customer signed in for another 30 days', async ({ page, context }) => {
  // Pages renew the session by themselves. One doing so late would undo the changes below.
  await page.route('**/api/session', (route) => route.abort());
  const email = await signIn(page);
  await page.unroute('**/api/session');
  const day = 24 * 60 * 60 * 1000;
  const file = path.resolve(process.env['EVERLUNE_DATA_DIR'] ?? '.data', 'everlune.sqlite');
  const db = new DatabaseSync(file);
  try {
    db.exec('PRAGMA busy_timeout = 5000');
    // As if they had signed in three weeks ago.
    db.prepare(
      'UPDATE sessions SET expires_at = ? WHERE user_id = (SELECT id FROM users WHERE email = ?)',
    ).run(Date.now() + 9 * day, email);
  } finally {
    db.close();
  }
  const session = async () =>
    (await context.cookies()).find(({ name }) => name === 'everlune_session');
  const old = await session();
  if (!old) throw new Error('Not signed in');
  await context.addCookies([{ ...old, expires: Math.round((Date.now() + 9 * day) / 1000) }]);

  await page.goto('/account');
  await expect
    .poll(async () => (await session())?.expires ?? 0)
    .toBeGreaterThan((Date.now() + 29 * day) / 1000);
  expect((await session())?.value).toBe(old.value);
});
