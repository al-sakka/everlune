import { currentDraft } from '@/lib/editor/edit-rules';
import { guestsCsv } from '@/lib/guests-csv';
import { requestLanguage } from '@/lib/server/language';
import { getPlatform } from '@/lib/server/platform';
import { editableInvitation } from '@/lib/server/request';
import { listReplies } from '@/lib/server/rsvps';

/** The couple's guest list as a spreadsheet (owner only). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await editableInvitation(id);
  if (!access) return new Response('Not found', { status: 404 });
  const replies = await listReplies((await getPlatform()).db, id);
  const draft = currentDraft(access.invitation, Date.now());
  const name = (access.invitation.slug ?? 'invitation').replace(/[^a-z0-9-]/g, '');
  return new Response(guestsCsv(replies, draft.event.timeZone || 'UTC', await requestLanguage()), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${name}-guests.csv"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
