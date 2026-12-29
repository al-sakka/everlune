import { type SheetLabels, sheetLabelLoader } from './sheet-labels';

export type GiftSheetLabels = SheetLabels<'gifts.form.'>;

export const loadGiftSheetLabels = sheetLabelLoader('gifts.form.');
