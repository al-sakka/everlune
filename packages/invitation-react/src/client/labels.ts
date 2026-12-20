import { translate, type RenderContext } from '@everlune/invitation-core';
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
