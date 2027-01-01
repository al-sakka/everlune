/**
 * How customers reach Everlune: the homepage, the footer and the policies. The footer also
 * writes out the email address and the phone number, which Paymob requires.
 *
 * Discord invites expire after 7 days unless they are made with "Expire after: Never".
 */
const EMAIL = 'info@everlune.me';

export const CONTACT = {
  whatsapp: 'https://wa.me/201010406009',
  phone: '+201010406009',
  address: EMAIL,
  email: `mailto:${EMAIL}`,
  discord: 'https://discord.gg/rScdE77Qyw',
  facebook: 'https://www.facebook.com/everlune.me',
  city: { en: 'Cairo, Egypt', ar: 'القاهرة، مصر' },
} as const;

/** A new message to us in Gmail, for computers without an email app (components/EmailLink.tsx). */
export const GMAIL_COMPOSE = `https://mail.google.com/mail/?view=cm&fs=1&to=${EMAIL}`;
