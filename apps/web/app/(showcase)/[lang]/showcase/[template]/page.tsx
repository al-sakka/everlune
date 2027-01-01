import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { ShowcasePage } from '@/components/showcase/ShowcasePage';
import { DEFAULT_LANGUAGE, inBoth, isLanguage, localHref } from '@/lib/language';
import { showcaseViewport } from '@/lib/showcase';
import {
  DEFAULT_SHOWCASE_TEMPLATE,
  isShowcaseTemplate,
  SHOWCASE_TEMPLATES,
  showcaseHref,
  showcaseStyle,
} from '@/lib/showcase-templates';
import { titlesIn } from '@/lib/titles';

interface Props {
  params: Promise<{ lang: string; template: string }>;
}

export const dynamicParams = false;
export const generateStaticParams = () =>
  SHOWCASE_TEMPLATES.map((template) => ({ template: template.id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, template } = await params;
  if (!isLanguage(lang) || !isShowcaseTemplate(template)) return {};
  const { name } = showcaseStyle(template);
  const addresses = inBoth((language) => localHref(showcaseHref(template), language));
  return {
    ...titlesIn({ en: `${name.en} · Sample invitation`, ar: `${name.ar} · نموذج دعوة` }, lang),
    alternates: {
      canonical: addresses[lang],
      languages: { ...addresses, 'x-default': addresses.en },
    },
  };
}

export async function generateViewport({ params }: Props): Promise<Viewport> {
  const { lang, template } = await params;
  return showcaseViewport(
    isShowcaseTemplate(template) ? template : DEFAULT_SHOWCASE_TEMPLATE,
    isLanguage(lang) ? lang : DEFAULT_LANGUAGE,
  );
}

export default async function ShowcaseTemplatePage({ params }: Props) {
  const { lang, template } = await params;
  if (!isLanguage(lang) || !isShowcaseTemplate(template)) notFound();
  return <ShowcasePage template={template} language={lang} />;
}
