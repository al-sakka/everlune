/**
 * How customers reach Everlune: the homepage, the footer and the policies. The WhatsApp number is
 * only in its link; the email address is also written in the footer.
 */
const EMAIL = 'info@everlune.me';

export const CONTACT = {
  whatsapp: 'https://wa.me/201010406009',
  address: EMAIL,
  email: `mailto:${EMAIL}`,
} as const;

/** A new message to us in Gmail, for computers without an email app (components/EmailLink.tsx). */
export const GMAIL_COMPOSE = `https://mail.google.com/mail/?view=cm&fs=1&to=${EMAIL}`;
