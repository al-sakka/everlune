/**
 * Google sign-in, Resend, Paymob and Workers AI point at local stand-ins (e2e/mocks/providers.mjs), so the real
 * sign-in and payment code runs without real accounts. playwright.config.ts passes these to the
 * server (they override .env.local); the specs use them to sign Paymob notifications.
 */
export const MOCK_PORT = Number(process.env['E2E_MOCK_PORT'] ?? 3299);
export const MOCKS = `http://localhost:${String(MOCK_PORT)}`;
export const PAYMOB_HMAC_SECRET = 'e2e-paymob-hmac';
export const CARD_INTEGRATION = 4001;
/** The account that approves InstaPay transfers. */
export const APPROVER = 'e2e-owner@example.com';

export const PROVIDERS = {
  GOOGLE_CLIENT_ID: 'e2e-google-client',
  GOOGLE_CLIENT_SECRET: 'e2e-google-secret',
  GOOGLE_AUTHORIZE_URL: `${MOCKS}/google/auth`,
  GOOGLE_TOKEN_URL: `${MOCKS}/google/token`,
  PAYMOB_API_BASE: `${MOCKS}/paymob`,
  PAYMOB_SECRET_KEY: 'e2e-paymob-secret',
  PAYMOB_PUBLIC_KEY: 'egy_pk_test_e2e',
  PAYMOB_HMAC_SECRET,
  PAYMOB_CARD_INTEGRATION_ID: String(CARD_INTEGRATION),
  PAYMOB_APPLE_PAY_INTEGRATION_ID: '',
  PAYMOB_GOOGLE_PAY_INTEGRATION_ID: '',
  PAYMOB_API_KEY: '',
  CARD_PAYMENTS: '',
  INSTAPAY_LINK: 'https://ipn.eg/S/e2e/instapay/abc123',
  INSTAPAY_QR: '',
  INSTAPAY_APPROVER_EMAIL: APPROVER,
  RESEND_API_KEY: 'e2e-resend-key',
  RESEND_API_BASE: `${MOCKS}/resend`,
  RESEND_DAILY_LIMIT: '5000',
  EVERLUNE_PUBLIC_URL: '',
  EVERLUNE_AI_API_BASE: `${MOCKS}/workers-ai`,
};
