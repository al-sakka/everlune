import { hmacSha512, safeEqual } from './crypto';

/**
 * Paymob (Egypt) payments.
 *
 *  - Checkout: the server creates a payment *intention* for the exact amount (Intention API,
 *    secret key) and the page renders Paymob's Pixel SDK with the intention's client secret.
 *    Card details go from the browser straight to Paymob; they never reach this server.
 *  - Confirmation: Paymob POSTs a "transaction processed" notification, signed with HMAC-SHA512
 *    over a fixed list of fields (`verifyTransaction`). The redirect back to the site carries
 *    the same fields and signature as query parameters. As a fallback (local development, where
 *    notifications cannot reach the machine) the server can ask Paymob for the order's
 *    transaction itself (`inquireTransaction`, needs PAYMOB_API_KEY).
 *
 * Nothing the browser says about a payment is trusted.
 */

export type PaymentMethod = 'card' | 'apple-pay' | 'google-pay';

export interface PaymobConfig {
  readonly apiBase: string;
  readonly secretKey: string;
  readonly publicKey: string;
  readonly hmacSecret: string;
  /** Optional: enables `inquireTransaction`. */
  readonly apiKey: string | null;
  /** Integration ids per method; only configured methods are offered. */
  readonly integrations: ReadonlyMap<PaymentMethod, number>;
}

const integrationId = (value: string | undefined): number | undefined => {
  const trimmed = value?.trim();
  return trimmed && /^\d+$/.test(trimmed) ? Number(trimmed) : undefined;
};

/** A configured value, or undefined when missing or blank. */
const setting = (value: string | undefined) => {
  const trimmed = value?.trim();
  return trimmed === '' ? undefined : trimmed;
};

export const paymobConfig = (env = process.env): PaymobConfig | null => {
  const secretKey = setting(env['PAYMOB_SECRET_KEY']);
  const publicKey = setting(env['PAYMOB_PUBLIC_KEY']);
  const hmacSecret = setting(env['PAYMOB_HMAC_SECRET']);
  const integrations = new Map<PaymentMethod, number>();
  const ids: [PaymentMethod, string][] = [
    ['card', 'PAYMOB_CARD_INTEGRATION_ID'],
    ['apple-pay', 'PAYMOB_APPLE_PAY_INTEGRATION_ID'],
    ['google-pay', 'PAYMOB_GOOGLE_PAY_INTEGRATION_ID'],
  ];
  for (const [method, name] of ids) {
    const id = integrationId(env[name]);
    if (id !== undefined) integrations.set(method, id);
  }
  if (!secretKey || !publicKey || !hmacSecret || integrations.size === 0) return null;
  return {
    apiBase: (setting(env['PAYMOB_API_BASE']) ?? 'https://accept.paymob.com').replace(/\/+$/, ''),
    secretKey,
    publicKey,
    hmacSecret,
    apiKey: setting(env['PAYMOB_API_KEY']) ?? null,
    integrations,
  };
};

// ------------------------------------------------------------------------------ intention

export interface IntentionRequest {
  /** Our order id; Paymob returns it as the order's merchant reference. */
  readonly reference: string;
  /** In the smallest unit (piastres for EGP). */
  readonly amount: number;
  readonly currency: string;
  readonly item: string;
  readonly customer: { readonly email: string; readonly name: string | null };
  readonly notificationUrl: string;
  readonly redirectionUrl: string;
}

export interface Intention {
  readonly id: string;
  readonly clientSecret: string;
  /** Paymob's order id: notifications and inquiries refer to it. */
  readonly orderId: string;
}

/** Paymob wants a first and last name; fall back to the email's local part. */
export const billingName = (name: string | null, email: string) => {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
  const first = words[0] ?? email.split('@')[0] ?? 'Customer';
  const last = words.slice(1).join(' ') || first;
  return { first_name: first.slice(0, 50), last_name: last.slice(0, 50) };
};

export const createIntention = async (
  config: PaymobConfig,
  request: IntentionRequest,
): Promise<Intention> => {
  const names = billingName(request.customer.name, request.customer.email);
  const response = await fetch(`${config.apiBase}/v1/intention/`, {
    method: 'POST',
    headers: {
      Authorization: `Token ${config.secretKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      amount: request.amount,
      currency: request.currency,
      payment_methods: [...config.integrations.values()],
      items: [{ name: request.item, amount: request.amount, quantity: 1 }],
      // Paymob requires these billing fields; "NA" is its documented value for unknown ones.
      billing_data: {
        ...names,
        email: request.customer.email,
        phone_number: 'NA',
        apartment: 'NA',
        floor: 'NA',
        street: 'NA',
        building: 'NA',
        city: 'NA',
        state: 'NA',
        country: 'EG',
      },
      customer: { ...names, email: request.customer.email },
      special_reference: request.reference,
      notification_url: request.notificationUrl,
      redirection_url: request.redirectionUrl,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await response.json().catch(() => ({}))) as {
    id?: unknown;
    client_secret?: unknown;
    intention_order_id?: unknown;
  };
  if (
    !response.ok ||
    typeof body.id !== 'string' ||
    typeof body.client_secret !== 'string' ||
    (typeof body.intention_order_id !== 'number' && typeof body.intention_order_id !== 'string')
  ) {
    // Paymob's validation errors name the offending field; they contain no secrets.
    throw new Error(
      `Paymob intention failed (${String(response.status)}): ${JSON.stringify(body).slice(0, 500)}`,
    );
  }
  return {
    id: body.id,
    clientSecret: body.client_secret,
    orderId: String(body.intention_order_id),
  };
};

// ---------------------------------------------------------------------------- transactions

/** The fields of a transaction this app relies on, normalised. */
export interface Transaction {
  readonly id: string;
  readonly providerOrderId: string;
  readonly merchantReference: string | null;
  readonly amount: number;
  readonly currency: string;
  readonly integrationId: number;
  readonly success: boolean;
  readonly pending: boolean;
  readonly refunded: boolean;
  readonly voided: boolean;
}

/**
 * The fields Paymob signs, in order (its "HMAC calculation" for transaction callbacks). Each
 * value is its string form, booleans as "true"/"false"; nested ones are read by dotted path.
 */
export const HMAC_FIELDS = [
  'amount_cents',
  'created_at',
  'currency',
  'error_occured',
  'has_parent_transaction',
  'id',
  'integration_id',
  'is_3d_secure',
  'is_auth',
  'is_capture',
  'is_refunded',
  'is_standalone_payment',
  'is_voided',
  'order.id',
  'owner',
  'pending',
  'source_data.pan',
  'source_data.sub_type',
  'source_data.type',
  'success',
] as const;

const read = (object: unknown, path: string): unknown => {
  let value: unknown = object;
  for (const part of path.split('.')) {
    if (typeof value !== 'object' || value === null) return undefined;
    value = (value as Record<string, unknown>)[part];
  }
  return value;
};

const text = (value: unknown): string => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
};

const signed = async (secret: string, values: readonly string[], hmac: string) =>
  safeEqual(await hmacSha512(secret, values.join('')), hmac.trim().toLowerCase());

const truthy = (value: unknown) => value === true || value === 'true';

const transaction = (get: (field: string) => unknown): Transaction | null => {
  const id = text(get('id'));
  const providerOrderId = text(get('order.id'));
  const amount = Number(text(get('amount_cents')));
  const integration = Number(text(get('integration_id')));
  if (
    !id ||
    !providerOrderId ||
    !Number.isSafeInteger(amount) ||
    !Number.isSafeInteger(integration)
  )
    return null;
  const reference = text(get('order.merchant_order_id'));
  return {
    id,
    providerOrderId,
    merchantReference: reference || null,
    amount,
    currency: text(get('currency')),
    integrationId: integration,
    success: truthy(get('success')),
    pending: truthy(get('pending')),
    refunded: truthy(get('is_refunded')),
    voided: truthy(get('is_voided')),
  };
};

/**
 * A "transaction processed" notification: `{ type: 'TRANSACTION', obj }` with `?hmac=` in the
 * URL. Returns the transaction only when the signature matches.
 */
export const verifyTransaction = async (
  config: PaymobConfig,
  body: unknown,
  hmac: string | null,
): Promise<Transaction | null> => {
  if (!hmac || read(body, 'type') !== 'TRANSACTION') return null;
  const obj = read(body, 'obj');
  if (typeof obj !== 'object' || obj === null) return null;
  const values = HMAC_FIELDS.map((field) => text(read(obj, field)));
  if (!(await signed(config.hmacSecret, values, hmac))) return null;
  return transaction((field) => read(obj, field));
};

/**
 * The redirect back from Paymob: the same fields as query parameters (`order` holds the order
 * id; nested source fields keep their dotted names), signed the same way.
 */
export const verifyRedirect = async (
  config: PaymobConfig,
  query: URLSearchParams,
): Promise<Transaction | null> => {
  const hmac = query.get('hmac');
  if (!hmac) return null;
  const get = (field: string) => query.get(field === 'order.id' ? 'order' : field);
  const values = HMAC_FIELDS.map((field) => get(field) ?? '');
  if (!(await signed(config.hmacSecret, values, hmac))) return null;
  return transaction((field) =>
    field === 'order.merchant_order_id' ? query.get('merchant_order_id') : get(field),
  );
};

/**
 * Asks Paymob for an order's latest transaction (fallback when notifications cannot reach this
 * server). The answer comes straight from Paymob over TLS, authenticated with the API key.
 */
export const inquireTransaction = async (
  config: PaymobConfig,
  providerOrderId: string,
): Promise<Transaction | null> => {
  if (!config.apiKey) return null;
  const auth = await fetch(`${config.apiBase}/api/auth/tokens`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ api_key: config.apiKey }),
    signal: AbortSignal.timeout(10_000),
  });
  const { token } = (await auth.json().catch(() => ({}))) as { token?: unknown };
  if (!auth.ok || typeof token !== 'string') {
    console.error('[everlune] Paymob auth failed', auth.status);
    return null;
  }
  const response = await fetch(`${config.apiBase}/api/ecommerce/orders/transaction_inquiry`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ auth_token: token, order_id: Number(providerOrderId) }),
    signal: AbortSignal.timeout(10_000),
  });
  // No transaction yet is a 404; anything else unexpected is logged.
  if (response.status === 404) return null;
  if (!response.ok) {
    console.error('[everlune] Paymob inquiry failed', response.status);
    return null;
  }
  const obj = (await response.json().catch(() => null)) as unknown;
  return transaction((field) => read(obj, field));
};
