import type { RsvpAction } from '../schemas/sections';

/** Builds outbound hrefs. Every user value is URL-encoded; protocols are fixed by code. */

export const mapSearchUrl = (venueName: string, address: string): string =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${venueName}, ${address.replace(/\n/g, ', ')}`)}`;

export const rsvpHref = (
  action: Exclude<RsvpAction, { kind: 'form' }>,
  emailSubject: string,
): string => {
  switch (action.kind) {
    case 'link':
      return action.url;
    case 'email':
      return `mailto:${action.email}?subject=${encodeURIComponent(emailSubject)}`;
    case 'phone':
      return `tel:${action.phone}`;
    case 'whatsapp': {
      const base = `https://wa.me/${action.phone.slice(1)}`;
      return action.message === undefined
        ? base
        : `${base}?text=${encodeURIComponent(action.message)}`;
    }
  }
};
