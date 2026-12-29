import { type SheetLabels, sheetLabelLoader } from './sheet-labels';

/** The reply form's own text; `{name}`, `{count}` and `{max}` are filled in the island. */
export type RsvpSheetLabels = SheetLabels<'rsvp.form.'>;

/** The form's text in the invitation's language, fetched once per page. */
export const loadRsvpSheetLabels = sheetLabelLoader('rsvp.form.');
