import { sheetLabelLoader } from './sheet-labels';

/** The keys of the gift sheet's own text (`gifts.form.*`, without the prefix). */
export const GIFT_SHEET_KEYS = [
  'title',
  'lead',
  'who',
  'both',
  'budget',
  'small',
  'medium',
  'special',
  'submit',
  'thinking',
  'ideas',
  'more',
  'finished',
  'done',
  'find',
  'note',
  'close',
  'errorInvalid',
  'errorUnavailable',
  'errorBusy',
] as const;

export type GiftSheetLabels = Readonly<Record<(typeof GIFT_SHEET_KEYS)[number], string>>;

export const loadGiftSheetLabels = sheetLabelLoader('gifts.form.', GIFT_SHEET_KEYS);
