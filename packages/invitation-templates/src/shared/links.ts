/** Attributes for links that leave the invitation (maps, external RSVP forms, WhatsApp). */
export const externalLinkProps = (href: string) =>
  href.startsWith('https://')
    ? ({ target: '_blank', rel: 'noopener noreferrer' } as const)
    : ({} as const);
