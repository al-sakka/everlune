import 'server-only';
import type { Metadata } from 'next';
import { cookies, headers } from 'next/headers';
import { cache } from 'react';
import {
  isLanguage,
  LANGUAGE_COOKIE,
  preferredLanguage,
  type Language,
  type Words,
} from '../language';
import { titlesIn } from '../titles';

/** The language to answer this request in: the visitor's choice, or else their browser's. */
export const requestLanguage = cache(async (): Promise<Language> => {
  const chosen = (await cookies()).get(LANGUAGE_COOKIE)?.value;
  if (isLanguage(chosen)) return chosen;
  return preferredLanguage((await headers()).get('accept-language'));
});

/** `generateMetadata` for a page whose title and description never change. */
export const titled =
  (
    title: Words,
    { description, ...rest }: { description?: Words; robots?: Metadata['robots'] } = {},
  ) =>
  async (): Promise<Metadata> => {
    const language = await requestLanguage();
    return {
      ...rest,
      ...titlesIn(title, language),
      ...(description ? { description: description[language] } : {}),
    };
  };
