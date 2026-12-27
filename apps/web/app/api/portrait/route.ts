import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { readJsonPost } from '@/lib/server/json-post';
import { getPlatform } from '@/lib/server/platform';
import { paintPublished, type PortraitResult } from '@/lib/server/portrait';
import { editableInvitation } from '@/lib/server/request';

const json = (status: number, body: PortraitResult) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/**
 * Paints the couple as children and adds it to their published invitation. The editor calls this
 * once the invitation is live, so nobody waits for the AI (15–40 seconds). A route rather than a
 * server action: actions run one at a time, and this one would hold up every save.
 */
export async function POST(request: Request) {
  const post = await readJsonPost(request, 256);
  if (!post.ok) return json(post.status, { status: 'none' });
  const id = (post.body as { id?: unknown } | null)?.id;
  const access = typeof id === 'string' ? await editableInvitation(id) : null;
  if (!access) return json(403, { status: 'none' });
  const work = paintPublished(await getPlatform(), access.invitation.id, Date.now());
  // Goes on for a while if the couple closes the page.
  after(() => work.catch(() => undefined));
  const { result, slug } = await work;
  if (slug) revalidatePath(`/i/${slug}`);
  return json(200, result);
}
