import type { RsvpFormAction } from '@everlune/invitation-core';

/*
 * Mirrors of the reply limits in invitation-core (rsvp-reply.ts), kept here so the guest's
 * download stays free of the schema library; a unit test keeps the two in step.
 */
export const RSVP_FORM_LIMITS = { name: 80, note: 300, phone: 24 } as const;
export const PHONE_PATTERN = /^\+?[\d\s()-]{6,24}$/;

/** What this device remembers about its reply, so the guest can see and change it. */
export interface StoredReply {
  readonly token: string;
  readonly attending: boolean;
  readonly name: string;
  readonly guests: number;
  readonly phone: string;
  readonly note: string;
}

/** Fills `{name}` placeholders. */
export const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );

export const storageKey = (action: RsvpFormAction) =>
  `everlune:rsvp:${action.endpoint ?? (typeof location === 'undefined' ? '' : location.pathname)}`;

/** Raised on this page when a reply is saved (the `storage` event only reaches other tabs). */
const SAVED_EVENT = 'everlune:rsvp-saved';

export const parseStored = (raw: string | null): StoredReply | null => {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<StoredReply>;
    if (typeof value.token !== 'string' || typeof value.attending !== 'boolean') return null;
    return {
      token: value.token,
      attending: value.attending,
      name: typeof value.name === 'string' ? value.name : '',
      guests: typeof value.guests === 'number' ? value.guests : value.attending ? 1 : 0,
      phone: typeof value.phone === 'string' ? value.phone : '',
      note: typeof value.note === 'string' ? value.note : '',
    };
  } catch {
    return null;
  }
};

export const readRaw = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

export const subscribe = (onChange: () => void) => {
  window.addEventListener('storage', onChange);
  window.addEventListener(SAVED_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(SAVED_EVENT, onChange);
  };
};

export const writeStored = (key: string, reply: StoredReply) => {
  try {
    localStorage.setItem(key, JSON.stringify(reply));
  } catch {
    // Private mode or storage full: the reply is saved on the server all the same.
  }
  window.dispatchEvent(new Event(SAVED_EVENT));
};
