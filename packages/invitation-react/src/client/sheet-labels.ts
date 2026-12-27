import type { Locale } from '@everlune/invitation-core';

/** Each language's catalog is its own small file, fetched only by guests who open a sheet. */
const CATALOGS: Readonly<Record<Locale, () => Promise<Readonly<Record<string, string>>>>> = {
  en: () => import('@everlune/invitation-core/messages/en').then((module) => module.en),
  ar: () => import('@everlune/invitation-core/messages/ar').then((module) => module.ar),
};

/**
 * Loads a sheet's text (`<prefix><key>` in the catalog) in the invitation's language, once per
 * page. A failed fetch (a dropped connection) is forgotten, so the next tap tries again.
 */
export const sheetLabelLoader = <K extends string>(prefix: string, keys: readonly K[]) => {
  const loaded = new Map<Locale, Promise<Readonly<Record<K, string>>>>();
  return (locale: Locale): Promise<Readonly<Record<K, string>>> => {
    let labels = loaded.get(locale);
    if (!labels) {
      labels = CATALOGS[locale]().then(
        (catalog) =>
          Object.fromEntries(keys.map((key) => [key, catalog[prefix + key] ?? ''])) as Readonly<
            Record<K, string>
          >,
      );
      labels.catch(() => {
        loaded.delete(locale);
      });
      loaded.set(locale, labels);
    }
    return labels;
  };
};
