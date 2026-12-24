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
