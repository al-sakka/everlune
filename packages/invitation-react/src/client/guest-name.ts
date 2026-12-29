/** The longest name the openings can greet on one or two lines. */
export const GUEST_NAME_MAX = 40;

/**
 * A guest's name without control and bidi characters or spare spaces. The two joiners stay: Persian
 * and Indic names are spelled with them, and joined emoji need them.
 */
export const tidyGuestName = (raw: string): string =>
  raw
    .normalize('NFC')
    .replace(/(?![\s\u200c\u200d])\p{C}/gu, '')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Who the invitation is for, or null for everyone: the name on a personal invitation
 * (`InvitationView`'s `guest`), else `?to=Sara` (or `?guest=`) in the address. Plain text,
 * trimmed and bounded. Browser only.
 */
export const guestName = (): string | null => {
  const params = new URLSearchParams(window.location.search);
  const raw =
    document.querySelector<HTMLElement>('[data-guest]')?.dataset['guest'] ??
    params.get('to') ??
    params.get('guest') ??
    '';
  // An empty name greets everyone.
  return tidyGuestName(raw).slice(0, GUEST_NAME_MAX) || null;
};
