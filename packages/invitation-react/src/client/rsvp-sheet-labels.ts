import { sheetLabelLoader } from './sheet-labels';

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

/** The form's text in the invitation's language, fetched once per page. */
export const loadRsvpSheetLabels = sheetLabelLoader('rsvp.form.', RSVP_SHEET_KEYS);
