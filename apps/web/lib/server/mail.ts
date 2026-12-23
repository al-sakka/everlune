import 'server-only';
import { getPlatform } from './platform';

/*
 * Outgoing email. In order of preference:
 *   1. Resend's HTTP API (RESEND_API_KEY + EVERLUNE_MAIL_FROM): works everywhere, including
 *      Cloudflare Workers, and is the production choice once a sending domain is verified.
 *   2. SMTP (EVERLUNE_SMTP_USER + EVERLUNE_SMTP_PASS, Gmail by default): needs Node.js, handy
 *      for development and small launches with a Gmail app password.
 *   3. The local outbox (apps/web/.data/outbox), for development without any account.
 */

export interface Mail {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
  readonly html?: string;
}

type Transport = 'resend' | 'smtp' | 'outbox' | 'none';

const env = (name: string): string | undefined => {
  const value = process.env[name]?.trim();
  return value === '' ? undefined : value;
};

const transport = async (): Promise<Transport> => {
  if (env('RESEND_API_KEY') && env('EVERLUNE_MAIL_FROM')) return 'resend';
  if (env('EVERLUNE_SMTP_USER') && env('EVERLUNE_SMTP_PASS')) return 'smtp';
  return (await getPlatform()).outbox ? 'outbox' : 'none';
};

/** True when email goes to the local outbox rather than a real inbox. */
export const mailIsLocal = async (): Promise<boolean> => (await transport()) === 'outbox';

const sendWithResend = async (mail: Mail): Promise<void> => {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env('RESEND_API_KEY') ?? ''}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env('EVERLUNE_MAIL_FROM'),
      to: [mail.to],
      subject: mail.subject,
      text: mail.text,
      ...(mail.html ? { html: mail.html } : {}),
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Resend responded ${String(response.status)} ${detail.slice(0, 200)}`);
  }
};

const sendWithSmtp = async (mail: Mail): Promise<void> => {
  const { createTransport } = await import('nodemailer');
  const user = env('EVERLUNE_SMTP_USER') ?? '';
  const port = Number(env('EVERLUNE_SMTP_PORT') ?? 465);
  const smtp = createTransport({
    host: env('EVERLUNE_SMTP_HOST') ?? 'smtp.gmail.com',
    port,
    secure: port === 465,
    // Gmail shows app passwords in groups of four ("abcd efgh ijkl mnop"); spaces are not part of it.
    auth: { user, pass: (env('EVERLUNE_SMTP_PASS') ?? '').replace(/\s+/g, '') },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  await smtp.sendMail({
    from: env('EVERLUNE_MAIL_FROM') ?? `Everlune <${user}>`,
    to: mail.to,
    subject: mail.subject,
    text: mail.text,
    ...(mail.html ? { html: mail.html } : {}),
  });
};

export const sendMail = async (mail: Mail): Promise<void> => {
  switch (await transport()) {
    case 'resend':
      return sendWithResend(mail);
    case 'smtp':
      return sendWithSmtp(mail);
    case 'outbox': {
      const { outbox } = await getPlatform();
      await outbox?.deliver({ to: mail.to, subject: mail.subject, text: mail.text });
      return;
    }
    case 'none':
      throw new Error(
        'No email provider configured: set RESEND_API_KEY + EVERLUNE_MAIL_FROM, or EVERLUNE_SMTP_USER + EVERLUNE_SMTP_PASS',
      );
  }
};

/** The sign-in code email: plain text plus a simple HTML version that renders in every client. */
export const loginCodeMail = (to: string, code: string): Mail => {
  const text = [
    `Your Everlune sign-in code is ${code}.`,
    '',
    'Enter it on the page where you asked for it. It expires in 10 minutes.',
    'If you did not ask for it, you can ignore this email.',
  ].join('\n');
  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background:#f6f0e6;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f0e6;padding:32px 16px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background:#0e1026;border-radius:16px;padding:36px 32px;font-family:Helvetica,Arial,sans-serif;color:#f6f0e6;">
          <tr><td style="font-family:Georgia,serif;font-size:22px;color:#e5c992;">Everlune</td></tr>
          <tr><td style="padding-top:24px;font-size:16px;line-height:1.5;">Your sign-in code:</td></tr>
          <tr><td style="padding:12px 0 20px;font-size:36px;letter-spacing:10px;font-weight:bold;color:#ffffff;">${code}</td></tr>
          <tr><td style="font-size:14px;line-height:1.6;color:#c9c3ba;">Enter it on the page where you asked for it. It expires in 10 minutes.<br>If you did not ask for it, you can ignore this email.</td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
  return { to, subject: `${code} is your Everlune code`, text, html };
};
