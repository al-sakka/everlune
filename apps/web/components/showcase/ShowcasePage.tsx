import { InvitationView } from '@everlune/invitation-react';
import { Track } from '@/components/Track';
import { reportInvitationError } from '@/lib/pipeline';
import type { Language } from '@/lib/language';
import { loadShowcase, showcaseSampleId } from '@/lib/showcase';
import type { ShowcaseTemplateId } from '@/lib/showcase-templates';
import { TemplateSwitcher } from './TemplateSwitcher';

/** A template's full live example, with the floating light/dark switch and "Use this template". */
export async function ShowcasePage({
  template,
  language,
}: {
  readonly template: ShowcaseTemplateId;
  readonly language: Language;
}) {
  const result = await loadShowcase(template, language);
  if (!result.ok) {
    reportInvitationError(result.error, { showcase: template, sample: showcaseSampleId(language) });
    throw new Error('Showcase unavailable');
  }
  const { context, template: view } = result.value;
  // Overscroll and the area behind the floating switcher match the invitation's palette.
  // The scrollbar takes its accent. Both are validated theme colour tokens.
  const { background, accent } = context.theme.tokens.colors;

  return (
    <>
      <style>{`:root{background-color:${background};--scroll-thumb:${accent}}`}</style>
      <Track step="example" />
      <TemplateSwitcher current={template} written={language} />
      <InvitationView context={context} template={view} />
    </>
  );
}
