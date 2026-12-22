import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { ShowcasePage } from '@/components/showcase/ShowcasePage';
import { showcaseViewport } from '@/lib/showcase';
import {
  DEFAULT_SHOWCASE_TEMPLATE,
  isShowcaseTemplate,
  SHOWCASE_TEMPLATES,
} from '@/lib/showcase-templates';

interface Props {
  params: Promise<{ template: string }>;
}

export const dynamicParams = false;
export const generateStaticParams = () =>
  SHOWCASE_TEMPLATES.map((template) => ({ template: template.id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { template } = await params;
  const name = SHOWCASE_TEMPLATES.find((item) => item.id === template)?.name ?? 'Template';
  return { title: `${name} · live example` };
}

export async function generateViewport({ params }: Props): Promise<Viewport> {
  const { template } = await params;
  return showcaseViewport(isShowcaseTemplate(template) ? template : DEFAULT_SHOWCASE_TEMPLATE);
}

export default async function ShowcaseTemplatePage({ params }: Props) {
  const { template } = await params;
  if (!isShowcaseTemplate(template)) notFound();
  return <ShowcasePage template={template} />;
}
