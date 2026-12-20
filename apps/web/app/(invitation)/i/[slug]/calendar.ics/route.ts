import { buildCalendarFile } from '@everlune/invitation-core';
import { siteUrl } from '@/lib/env';
import { invitationSource, staticInvitationSlugs } from '@/lib/invitation-source';
import { pipeline, reportInvitationError } from '@/lib/pipeline';

export const dynamic = 'force-static';
export const generateStaticParams = () => staticInvitationSlugs().map((slug) => ({ slug }));

/** iCalendar export of the wedding event (no template code is loaded for this). */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const raw = await invitationSource.load(slug);
  if (raw === undefined) return new Response('Not found', { status: 404 });

  const result = pipeline.prepareContext(raw);
  if (!result.ok) {
    reportInvitationError(result.error, { slug, route: 'calendar' });
    return new Response('Unavailable', { status: 500 });
  }

  const url = new URL(`/i/${slug}`, siteUrl).href;
  return new Response(
    buildCalendarFile(result.value.context, { url, uidDomain: new URL(siteUrl).hostname }),
    {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': `attachment; filename="${slug}.ics"`,
        'Cache-Control': 'public, max-age=3600',
      },
    },
  );
}
