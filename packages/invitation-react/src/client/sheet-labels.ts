import type { Locale, MessageKey } from '@everlune/invitation-core';

/** Each language's catalog is its own small file, fetched only by guests who open a sheet. */
const CATALOGS: Readonly<Record<Locale, () => Promise<Readonly<Record<string, string>>>>> = {
  en: () => import('@everlune/invitation-core/messages/en').then((module) => module.en),
  ar: () => import('@everlune/invitation-core/messages/ar').then((module) => module.ar),
};

/** The keys that start with `Prefix`, without it. */
type KeysAfter<Prefix extends string> = MessageKey extends infer Key
  ? Key extends `${Prefix}${infer Rest}`
    ? Rest
    : never
  : never;

export type SheetLabels<Prefix extends string> = Readonly<Record<KeysAfter<Prefix>, string>>;

/**
 * Loads a sheet's text (every `<prefix>…` in the catalog) in the invitation's language, once per
 * page. The keys are found by their prefix: listing them here would weigh on every first load. A
 * failed fetch (a dropped connection) is forgotten, so the next tap tries again.
 */
export const sheetLabelLoader = <Prefix extends string>(prefix: Prefix) => {
  const loaded = new Map<Locale, Promise<SheetLabels<Prefix>>>();
  return (locale: Locale): Promise<SheetLabels<Prefix>> => {
    let labels = loaded.get(locale);
    if (!labels) {
      labels = CATALOGS[locale]().then(
        (catalog) =>
          Object.fromEntries(
            Object.entries(catalog)
              .filter(([key]) => key.startsWith(prefix))
              .map(([key, text]) => [key.slice(prefix.length), text]),
          ) as SheetLabels<Prefix>,
      );
      labels.catch(() => {
        loaded.delete(locale);
      });
      loaded.set(locale, labels);
    }
    return labels;
  };
};
