import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { LanguageProvider } from '@/components/language/LanguageProvider';
import { fontVariables } from '@/lib/fonts';
import { directionOf } from '@/lib/language';
import { requestLanguage } from '@/lib/server/language';
import '../globals.css';
import '../brand.css';
import '../language-turn.css';
import styles from './site.module.css';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: { default: 'Everlune', template: '%s · Everlune' },
  description: {
    en: 'Your wedding story, told in pictures and shared in a single link.',
    ar: 'حكاية زفافكما بالصور، في رابط تشاركانه مع من تحبّان.',
  }[await requestLanguage()],
});

/** The pages a couple works on. Their address is the same in both languages: a cookie decides. */
export default async function SiteLayout({ children }: { children: ReactNode }) {
  const language = await requestLanguage();
  return (
    <html
      lang={language}
      dir={directionOf(language)}
      className={fontVariables}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      {/* Extensions such as Grammarly add attributes to <body> before React hydrates. */}
      <body className={styles['body']} data-site="" suppressHydrationWarning>
        <LanguageProvider initial={language}>{children}</LanguageProvider>
      </body>
    </html>
  );
}
