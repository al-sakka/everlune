'use client';

import { usePathname, useRouter } from 'next/navigation';
import { LANGUAGE_NAMES, localHref, type Language } from '@/lib/language';
import { useLanguage } from './LanguageProvider';
import styles from './LanguageSwitch.module.css';
import { turnLanguage, warm } from './turn';

const SHORT = { en: 'EN', ar: 'ع' } as const;

/**
 * Changes the whole site between English and Arabic. It names the language it leads to, in that
 * language, so the people who need it can read it. `look`: `night` on a dark footer; `short` is
 * always the small form, which phones get anyway.
 */
export function LanguageSwitch({
  look = 'day',
  short = false,
  glide = false,
  className,
  onTurn,
}: {
  readonly look?: 'day' | 'night';
  readonly short?: boolean;
  /** The one in the header travels across with it. */
  readonly glide?: boolean;
  readonly className?: string | undefined;
  /** Runs just before the page turns. */
  readonly onTurn?: () => void;
}) {
  const other: Language = useLanguage() === 'en' ? 'ar' : 'en';
  const router = useRouter();
  const pathname = usePathname();
  const prepare = () => {
    // An example is another page in the other language; the homepage holds both.
    const there = localHref(pathname, other);
    if (pathname.includes('/showcase/') && there !== pathname) router.prefetch(there);
    warm(other).catch(() => undefined);
  };
  return (
    <button
      type="button"
      lang={other}
      className={className ? `${styles['switch']} ${className}` : styles['switch']}
      data-look={look}
      data-short={short || undefined}
      data-glide={glide ? 'switch' : undefined}
      data-language-switch=""
      onPointerEnter={prepare}
      onPointerDown={prepare}
      onFocus={prepare}
      onClick={(event) => {
        onTurn?.();
        void turnLanguage(other, event.currentTarget);
      }}
    >
      <span className={styles['full']}>{LANGUAGE_NAMES[other]}</span>
      <span className={styles['short']} aria-hidden="true">
        {SHORT[other]}
      </span>
    </button>
  );
}
