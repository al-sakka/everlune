/**
 * Email to customers, through Resend's API (https://resend.com/docs/api-reference/emails).
 * The domain is verified there; RESEND_API_KEY only needs "Sending access".
 */

export interface EmailConfig {
  readonly apiKey: string;
  readonly apiBase: string;
}

export interface Email {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
  readonly html: string;
  /** The same key within a day is the same email: it is delivered once. */
  readonly idempotencyKey?: string;
}

const FROM = 'Everlune <info@everlune.me>';
const TIMEOUT_MS = 10_000;

/** Undefined when email is not set up. RESEND_API_BASE is for the browser tests. */
export const emailFromEnv = (env = process.env): EmailConfig | undefined => {
  const apiKey = env['RESEND_API_KEY']?.trim();
  if (!apiKey) return undefined;
  return { apiKey, apiBase: env['RESEND_API_BASE']?.trim() ?? 'https://api.resend.com' };
};

/** What Resend sends in a day: 100 on its free plan. RESEND_DAILY_LIMIT raises it with the plan. */
export const emailsPerDay = (env = process.env): number => {
  const limit = Number(env['RESEND_DAILY_LIMIT']);
  return Number.isInteger(limit) && limit > 0 ? limit : 100;
};

/** Whether the email was accepted for delivery. */
export const sendEmail = async (
  config: EmailConfig,
  { idempotencyKey, ...email }: Email,
): Promise<boolean> => {
  try {
    const response = await fetch(`${config.apiBase}/emails`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      },
      body: JSON.stringify({ from: FROM, ...email }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.ok) return true;
    // This key was used today, so that email is on its way: only the answer was lost.
    if (response.status === 409 && idempotencyKey) return true;
    // Never the answer itself: it can repeat the customer's address.
    console.error('[everlune] email not sent', response.status);
  } catch (error) {
    console.error('[everlune] email not sent', error instanceof Error ? error.name : 'error');
  }
  return false;
};
