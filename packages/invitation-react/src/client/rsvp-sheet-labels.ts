import type { Locale } from '@everlune/invitation-core';

/** The keys of the reply form's own text (`rsvp.form.*`, without the prefix). */
export const RSVP_SHEET_KEYS = [
  'title',
  'choice',
  'accept',
  'decline',
  'name',
  'namePlaceholder',
  'guests',
  'guestsHint',
  'fewer',
  'more',
  'phone',
  'note',
  'optional',
  'privacy',
  'submit',
  'update',
  'sending',
  'close',
  'done',
  'change',
  'thanksYes',
  'savedOne',
  'savedMany',
  'thanksNo',
  'savedNo',
  'errorChoice',
  'errorName',
  'errorPhone',
  'errorSend',
  'errorClosed',
  'errorBusy',
  'demo',
] as const;

export type RsvpSheetKey = (typeof RSVP_SHEET_KEYS)[number];
/** The form's text; `{name}`, `{count}` and `{max}` are filled in the island. */
export type RsvpSheetLabels = Readonly<Record<RsvpSheetKey, string>>;

/** Each language's catalog is its own small file, fetched only by guests who open the form. */
const CATALOGS: Readonly<Record<Locale, () => Promise<Readonly<Record<string, string>>>>> = {
  en: () => import('@everlune/invitation-core/messages/en').then((module) => module.en),
  ar: () => import('@everlune/invitation-core/messages/ar').then((module) => module.ar),
};

const loaded = new Map<Locale, Promise<RsvpSheetLabels>>();

/**
 * The form's text in the invitation's language, fetched once per page. A failed fetch (a
 * dropped connection) is forgotten, so the next tap tries again.
 */
export const loadRsvpSheetLabels = (locale: Locale): Promise<RsvpSheetLabels> => {
  let labels = loaded.get(locale);
  if (!labels) {
    labels = CATALOGS[locale]().then(
      (catalog) =>
        Object.fromEntries(
          RSVP_SHEET_KEYS.map((key) => [key, catalog[`rsvp.form.${key}`] ?? '']),
        ) as RsvpSheetLabels,
    );
    labels.catch(() => {
      loaded.delete(locale);
    });
    loaded.set(locale, labels);
  }
  return labels;
};
