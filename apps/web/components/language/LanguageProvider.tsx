'use client';

import { usePathname, useRouter } from 'next/navigation';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {
  directionOf,
  isLanguage,
  LANGUAGE_COOKIE,
  LANGUAGE_COOKIE_MAX_AGE,
  localHref,
  type Both,
  type Language,
} from '@/lib/language';
import { TITLE_META } from '@/lib/titles';
import { chooseLanguage, chosenLanguage, onLanguageChosen } from './store';

const LanguageContext = createContext<Language>('en');

/** The language the page is in now. */
export const useLanguage = () => useContext(LanguageContext);

/** Picks a text (or anything else) in the page's language: `say({ en: 'Save', ar: 'حفظ' })`. */
export const useSay = () => {
  const language = useLanguage();
  return useCallback(<T,>(both: Both<T>): T => both[language], [language]);
};

/** A text in both languages, for server components. Attributes need `useSay`. */
export function T({ en, ar }: Both<ReactNode>) {
  return useSay()({ en, ar });
}

export const rememberLanguage = (language: Language) => {
  document.cookie = `${LANGUAGE_COOKIE}=${language}; path=/; max-age=${String(LANGUAGE_COOKIE_MAX_AGE)}; samesite=lax`;
};

const rememberedLanguage = (): Language | undefined => {
  const value = document.cookie
    .split('; ')
    .find((cookie) => cookie.startsWith(`${LANGUAGE_COOKIE}=`))
    ?.slice(LANGUAGE_COOKIE.length + 1);
  return isLanguage(value) ? value : undefined;
};

/** Writes the language on the document itself: screen readers, fonts and the direction follow it. */
export const markDocument = (language: Language) => {
  const root = document.documentElement;
  root.lang = language;
  root.dir = directionOf(language);
  const title = document.querySelector<HTMLMetaElement>(`meta[name="${TITLE_META[language]}"]`);
  if (title && document.title !== title.content) document.title = title.content;
};

/**
 * Gives the pages below their language. `initial` is the one the server wrote them in.
 * `addressed`: the homepage and the examples, which have an address per language.
 */
export function LanguageProvider({
  initial,
  addressed = false,
  children,
}: {
  readonly initial: Language;
  readonly addressed?: boolean;
  readonly children: ReactNode;
}) {
  const language = useSyncExternalStore(
    onLanguageChosen,
    () => chosenLanguage() ?? initial,
    () => initial,
  );
  const router = useRouter();
  const pathname = usePathname();

  useLayoutEffect(() => {
    markDocument(language);
  }, [language, pathname]);

  // The Back button can bring a page back exactly as it was left, from before the switch was used.
  useEffect(() => {
    const follow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      const remembered = rememberedLanguage();
      if (remembered) chooseLanguage(remembered);
    };
    window.addEventListener('pageshow', follow);
    return () => {
      window.removeEventListener('pageshow', follow);
    };
  }, []);

  // Opening the Arabic address is a choice too: the studio and the payment page follow it.
  useEffect(() => {
    if (addressed && language === 'ar') rememberLanguage(language);
  }, [addressed, language]);

  // Going back to a page from before the switch: it gets its address in the chosen language.
  useEffect(() => {
    if (!addressed) return;
    const { pathname: path, search, hash } = window.location;
    const right = localHref(path, language);
    if (right === path || right === path.replace(/\/$/, '')) return;
    if (/^\/(?:ar)?\/?$/.test(path)) {
      // The homepage holds both languages already.
      window.history.replaceState(null, '', right + search + hash);
    } else {
      router.replace(right + search + hash, { scroll: false });
    }
  }, [addressed, language, pathname, router]);

  return <LanguageContext value={language}>{children}</LanguageContext>;
}
