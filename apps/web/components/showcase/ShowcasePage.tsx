import { InvitationView } from '@everlune/invitation-react';
import { Track } from '@/components/Track';
import { reportInvitationError } from '@/lib/pipeline';
import { loadShowcase, SHOWCASE_SAMPLE_ID } from '@/lib/showcase';
import type { ShowcaseTemplateId } from '@/lib/showcase-templates';
import { TemplateSwitcher } from './TemplateSwitcher';

/** A template's full live example, with the floating light/dark switch and "Use this template". */
export async function ShowcasePage({ template }: { readonly template: ShowcaseTemplateId }) {
  const result = await loadShowcase(template);
  if (!result.ok) {
    reportInvitationError(result.error, { showcase: template, sample: SHOWCASE_SAMPLE_ID });
    throw new Error('Showcase unavailable');
  }
  const { context, template: view } = result.value;
  // Overscroll and the area behind the floating switcher match the invitation's palette.
  // The value is a validated theme colour token.
  const background = context.theme.tokens.colors.background;

  return (
    <>
      <style>{`html{background-color:${background}}`}</style>
      <Track step="example" />
      <TemplateSwitcher current={template} />
      <InvitationView context={context} template={view} />
    </>
  );
}
