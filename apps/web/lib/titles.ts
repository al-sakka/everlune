import type { Metadata } from 'next';
import type { Language, Words } from './language';

/** Where a page keeps its title in each language, so changing the language changes the tab too. */
export const TITLE_META: Words = { en: 'everlune:title:en', ar: 'everlune:title:ar' };

const BRAND = 'Everlune';

/** A page's title in `language`, and both of them for the language switch. */
export const titlesIn = (
  title: Words,
  language: Language,
  { bare = false }: { /** The title already names Everlune. */ readonly bare?: boolean } = {},
): Pick<Metadata, 'title' | 'other'> => {
  const full = (text: string) => (bare ? text : `${text} · ${BRAND}`);
  return {
    title: { absolute: full(title[language]) },
    other: { [TITLE_META.en]: full(title.en), [TITLE_META.ar]: full(title.ar) },
  };
};
