/**
 * How customers reach Everlune: the homepage, the footer and the policies. The WhatsApp number is
 * only in its link; the email address is also written in the footer.
 *
 * Discord invites expire after 7 days unless they are made with "Expire after: Never".
 */
const EMAIL = 'info@everlune.me';

export const CONTACT = {
  whatsapp: 'https://wa.me/201010406009',
  address: EMAIL,
  email: `mailto:${EMAIL}`,
  discord: 'https://discord.gg/rScdE77Qyw',
  facebook: 'https://www.facebook.com/everlune.me',
  city: 'Cairo, Egypt',
} as const;

/** A new message to us in Gmail, for computers without an email app (components/EmailLink.tsx). */
export const GMAIL_COMPOSE = `https://mail.google.com/mail/?view=cm&fs=1&to=${EMAIL}`;
