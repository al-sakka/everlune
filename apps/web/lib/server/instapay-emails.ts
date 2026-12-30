import { money } from '../money';
import { CONTACT } from '../contact';
import type { Email } from './email';
import type { Transfer } from './instapay';

/** The short emails around an InstaPay transfer. Plain on purpose: they say one thing each. */

const escape = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const compose = (
  to: string,
  subject: string,
  lines: readonly string[],
  { href, label }: { href: string; label: string },
): Email => ({
  to,
  subject,
  text: [...lines, `${label}: ${href}`].join('\n\n'),
  html: `<div style="max-width:480px;margin:0 auto;padding:24px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:17px;line-height:26px;color:#2b1424">${lines
    .map((line) => `<p style="margin:0 0 16px">${escape(line)}</p>`)
    .join(
      '',
    )}<p style="margin:24px 0 0"><a href="${escape(href)}" style="display:inline-block;padding:15px 30px;border-radius:999px;background:#7a1f47;color:#ffffff;font-weight:600;text-decoration:none">${escape(label)}</a></p></div>`,
});

/** To Everlune's own inbox. It opens the list; approving takes a tap there, as mail apps open links alone. */
export const transferToCheck = (transfer: Transfer, origin: string): Email => {
  const { referral } = transfer;
  const amount = money(transfer.amount, transfer.currency);
  return {
    ...compose(
      CONTACT.address,
      `InstaPay: check ${amount} from ${transfer.sender}`,
      [
        'A customer says they paid by InstaPay.',
        `Amount: ${amount}`,
        `Name: ${transfer.sender}`,
        `Referral code: ${referral ? `${referral.code} (${String(referral.percent)}% off)` : 'none'}`,
        `Everlune account: ${transfer.email}`,
        'Approve it only once you see the money in your bank account.',
      ],
      { href: `${origin}/account/payments`, label: 'Check and approve' },
    ),
    idempotencyKey: `instapay-check:${transfer.orderId}:${String(transfer.claimedAt)}`,
  };
};

/** To the customer, who may have closed the page long ago. */
export const transferApproved = (transfer: Transfer, invitationId: string, origin: string) => ({
  ...compose(
    transfer.email,
    'Your payment has arrived',
    [
      `We received your ${money(transfer.amount, transfer.currency)}. Thank you!`,
      'Your invitation is ready to create.',
    ],
    { href: `${origin}/create/${invitationId}`, label: 'Create my invitation' },
  ),
  idempotencyKey: `instapay-approved:${transfer.orderId}`,
});

export const transferNotFound = (transfer: Transfer, origin: string) => ({
  ...compose(
    transfer.email,
    'We could not find your transfer',
    [
      `We could not find ${money(transfer.amount, transfer.currency)} from ${transfer.sender} by InstaPay.`,
      'If you sent it, check the name and the amount in InstaPay, then tell us again on the payment page. You do not need to pay twice.',
    ],
    { href: `${origin}/checkout`, label: 'Open the payment page' },
  ),
  idempotencyKey: `instapay-declined:${transfer.orderId}:${String(transfer.claimedAt)}`,
});
