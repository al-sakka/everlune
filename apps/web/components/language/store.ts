import type { Language } from '@/lib/language';

/**
 * The language chosen on this page load, if the visitor used the switch. It wins over the one the
 * page was made in, so a page kept by the router from before the switch still appears in the
 * right language. Lives outside React: it has to survive moving between pages.
 */
let chosen: Language | undefined;
const listeners = new Set<() => void>();

export const chosenLanguage = () => chosen;

export const chooseLanguage = (language: Language) => {
  chosen = language;
  for (const listener of listeners) listener();
};

export const onLanguageChosen = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
