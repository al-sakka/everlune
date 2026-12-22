/** Server-side configuration, read once. */
export const siteUrl = process.env['EVERLUNE_SITE_URL'] ?? 'http://localhost:3000';

/**
 * WhatsApp number for the homepage's "chat with us" button, in international format without
 * "+" or spaces (e.g. 201001234567). The button is hidden when unset. Read at build time.
 */
export const contactWhatsapp = (() => {
  const value = process.env['EVERLUNE_WHATSAPP']?.replace(/\D/g, '');
  return value && value.length >= 8 ? value : undefined;
})();
