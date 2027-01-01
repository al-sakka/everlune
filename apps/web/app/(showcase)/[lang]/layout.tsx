import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { LanguageProvider } from '@/components/language/LanguageProvider';
import { siteUrl } from '@/lib/env';
import { fontVariables } from '@/lib/fonts';
import { directionOf, inBoth, isLanguage, LANGUAGES, localHref } from '@/lib/language';
import { titlesIn } from '@/lib/titles';
import '../../globals.css';
import '../../brand.css';
import '../../language-turn.css';

interface Props {
  readonly params: Promise<{ lang: string }>;
}

/**
 * One set of static pages per language. English keeps the plain addresses (`/`, `/showcase/…`)
 * and Arabic is under `/ar`; next.config.ts maps both here.
 */
export const dynamicParams = false;
export const generateStaticParams = () => LANGUAGES.map((lang) => ({ lang }));

const TITLE = {
  en: 'Everlune · Wedding invitations that tell your story',
  ar: 'Everlune · دعوات زفاف تروي حكايتكما',
};
const DESCRIPTION = {
  en: 'Invite your guests into your story, from your childhood photos to the place you’ll say “I do.”',
  ar: 'من صور الطفولة إلى مكان الاحتفال، شاركا ضيوفكما الحكاية في دعوة زفافكما.',
};
const PICTURE_ALT = {
  en: 'Everlune wedding invitations opening on three phones',
  ar: 'دعوات زفاف من Everlune على شاشات ثلاثة هواتف',
};
const addresses = inBoth((language) => localHref('/', language));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLanguage(lang)) return {};
  return {
    metadataBase: new URL(siteUrl),
    ...titlesIn(TITLE, lang, { bare: true }),
    description: DESCRIPTION[lang],
    alternates: {
      canonical: addresses[lang],
      languages: { ...addresses, 'x-default': addresses.en },
    },
    openGraph: {
      type: 'website',
      siteName: 'Everlune',
      locale: lang === 'ar' ? 'ar_AR' : 'en_US',
      images: [
        { url: `/og/everlune-${lang}.jpg`, width: 1200, height: 630, alt: PICTURE_ALT[lang] },
      ],
    },
    twitter: { card: 'summary_large_image' },
  };
}

/**
 * The background of an example is set per template.
 * `suppressHydrationWarning`: a template's opening script marks <html> before hydration.
 * `data-showcase`: template examples play their opening on every load, and its
 * scroll cue makes room for the examples' floating call to action.
 */
export default async function ShowcaseLayout({
  params,
  children,
}: Props & { readonly children: ReactNode }) {
  const { lang } = await params;
  if (!isLanguage(lang)) notFound();
  return (
    <html
      lang={lang}
      dir={directionOf(lang)}
      className={fontVariables}
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      data-showcase=""
    >
      {/* Extensions such as Grammarly add attributes to <body> before React hydrates. */}
      <body suppressHydrationWarning>
        <LanguageProvider initial={lang} addressed>
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}
