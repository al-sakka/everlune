import { type Locale, translate, type RenderContext } from '@everlune/invitation-core';
import type { CountdownLabels } from './Countdown';

/** Builds the serialisable label set passed to the `Countdown` island from the render context. */
export const countdownLabels = (context: RenderContext): CountdownLabels => {
  const t = (key: Parameters<typeof translate>[1]) => translate(context.messages, key);
  return {
    label: t('countdown.label'),
    days: t('countdown.days'),
    hours: t('countdown.hours'),
    minutes: t('countdown.minutes'),
    seconds: t('countdown.seconds'),
    today: t('countdown.today'),
    passed: t('countdown.passed'),
  };
};

/**
 * What the RSVP button shows before its form is opened: the guest's earlier reply. The form's
 * own text is loaded when the guest reaches for the button (see rsvp-sheet-labels.ts), so it
 * does not weigh on every invitation's first load.
 */
export interface RsvpLabels {
  readonly locale: Locale;
  /** `{count}` is filled in the island. */
  readonly repliedYes: string;
  readonly repliedNo: string;
}

/** Builds the serialisable label set passed to the `RsvpForm` island from the render context. */
export const rsvpLabels = (context: RenderContext): RsvpLabels => ({
  locale: context.locale.code,
  // The placeholder stays in the text: the island fills it with the number of guests.
  repliedYes: translate(context.messages, 'rsvp.form.repliedYes', { count: '{count}' }),
  repliedNo: translate(context.messages, 'rsvp.form.repliedNo'),
});
