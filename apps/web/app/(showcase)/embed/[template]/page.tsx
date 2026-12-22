import { InvitationView } from '@everlune/invitation-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { reportInvitationError } from '@/lib/pipeline';
import { loadShowcase, SHOWCASE_SAMPLE_ID } from '@/lib/showcase';
import { isShowcaseTemplate, SHOWCASE_TEMPLATES } from '@/lib/showcase-templates';

interface Props {
  params: Promise<{ template: string }>;
}

/**
 * The bare showcase invitation, framed by the homepage's phone preview (same origin only; see
 * next.config). No switcher, bar or closing section: just what a guest sees.
 */
export const dynamicParams = false;
export const generateStaticParams = () =>
  SHOWCASE_TEMPLATES.map((template) => ({ template: template.id }));

export const metadata: Metadata = {
  title: 'Live preview',
  robots: { index: false, follow: false },
};

export default async function EmbedPage({ params }: Props) {
  const { template } = await params;
  if (!isShowcaseTemplate(template)) notFound();
  const result = await loadShowcase(template);
  if (!result.ok) {
    reportInvitationError(result.error, { embed: template, sample: SHOWCASE_SAMPLE_ID });
    throw new Error('Preview unavailable');
  }
  const { context, template: view } = result.value;
  const background = context.theme.tokens.colors.background;
  return (
    <>
      {/* Validated theme colour token. The preview is driven by its parent, so no scrollbar. */}
      <style>{`html{background-color:${background};scrollbar-width:none}html::-webkit-scrollbar{display:none}`}</style>
      <InvitationView context={context} template={view} />
    </>
  );
}
