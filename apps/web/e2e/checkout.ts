import { createHmac } from 'node:crypto';
import { type APIRequestContext, expect, type Page } from '@playwright/test';
import { CARD_INTEGRATION, MOCKS, PAYMOB_HMAC_SECRET } from './providers';

interface Intention {
  readonly intention_order_id: number;
  readonly amount: number;
  readonly currency: string;
  readonly special_reference: string;
}

/** Paymob's payment SDK and Google Pay are third parties: keep tests off the network. */
export const blockPaymentProviders = async (page: Page) => {
  await page.route(/^https:\/\/([a-z0-9-]+\.)*(paymob\.com|pay\.google\.com)\//, (route) =>
    route.abort(),
  );
};

/** A "transaction processed" notification, signed like Paymob signs it. */
export const paymobNotification = (
  intention: Intention,
  overrides: Record<string, unknown> = {},
) => {
  const obj = {
    id: Math.floor(Math.random() * 1e9),
    pending: false,
    amount_cents: intention.amount,
    success: true,
    is_auth: false,
    is_capture: false,
    is_standalone_payment: true,
    is_voided: false,
    is_refunded: false,
    is_3d_secure: true,
    integration_id: CARD_INTEGRATION,
    has_parent_transaction: false,
    order: { id: intention.intention_order_id, merchant_order_id: intention.special_reference },
    created_at: new Date().toISOString(),
    currency: intention.currency,
    error_occured: false,
    owner: 1,
    source_data: { type: 'card', pan: '2346', sub_type: 'MasterCard' },
    ...overrides,
  };
  const fields = [
    obj.amount_cents,
    obj.created_at,
    obj.currency,
    obj.error_occured,
    obj.has_parent_transaction,
    obj.id,
    obj.integration_id,
    obj.is_3d_secure,
    obj.is_auth,
    obj.is_capture,
    obj.is_refunded,
    obj.is_standalone_payment,
    obj.is_voided,
    obj.order.id,
    obj.owner,
    obj.pending,
    obj.source_data.pan,
    obj.source_data.sub_type,
    obj.source_data.type,
    obj.success,
  ];
  const hmac = createHmac('sha512', PAYMOB_HMAC_SECRET)
    .update(fields.map(String).join(''))
    .digest('hex');
  return { body: { type: 'TRANSACTION', obj }, hmac };
};

/** Signs in through the Google stand-in; the page ends on the payment page. */
export const signIn = async (page: Page) => {
  await blockPaymentProviders(page);
  await page.goto('/create');
  await page.getByRole('link', { name: 'Begin' }).click();
  await page.waitForURL(/\/sign-in\?next=(%2F|\/)checkout$/);
  await page.getByRole('link', { name: 'Continue with Google' }).click();
  await page.waitForURL(/\/checkout$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Payment' })).toBeVisible();
  const signedIn = await page.getByText(/^Signed in as /).textContent();
  const email = signedIn?.replace('Signed in as ', '').trim();
  if (!email) throw new Error('No signed-in email on the payment page');
  return email;
};

/** The emails sent to this address, newest first. */
export const inbox = async (request: APIRequestContext, email: string) => {
  const response = await request.get(`${MOCKS}/__inbox?email=${encodeURIComponent(email)}`);
  expect(response.status()).toBe(200);
  return (await response.json()) as { subject: string; html: string }[];
};

/** The newest code sent to this address. */
export const emailedCode = async (request: APIRequestContext, email: string) => {
  for (const { subject } of await inbox(request, email)) {
    const code = /^\d{6}/.exec(subject)?.[0];
    if (code) return code;
  }
  throw new Error(`No code was sent to ${email}`);
};

/** The intention the payment page created for this customer. */
export const intentionFor = async (request: APIRequestContext, email: string) => {
  let intention: Intention | undefined;
  await expect
    .poll(
      async () => {
        const response = await request.get(
          `${MOCKS}/__intention?email=${encodeURIComponent(email)}`,
        );
        if (response.ok()) intention = (await response.json()) as Intention;
        return response.status();
      },
      { timeout: 15_000 },
    )
    .toBe(200);
  if (!intention) throw new Error('No payment intention');
  return intention;
};

/** Paymob confirms the payment to the server, as its real notification would. */
export const confirmPayment = async (request: APIRequestContext, email: string) => {
  const intention = await intentionFor(request, email);
  const { body, hmac } = paymobNotification(intention);
  const response = await request.post(`/api/payments/paymob?hmac=${hmac}`, { data: body });
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ outcome: 'paid' });
};

/** Begin → sign in with Google → pay → the editor of the new invitation. */
export const signInAndPay = async (page: Page, request: APIRequestContext) => {
  const email = await signIn(page);
  await confirmPayment(request, email);
  await page.waitForURL(/\/create\/[a-z0-9]+$/, { timeout: 20_000 });
  return email;
};
