import { NextResponse } from 'next/server';
import { allow } from '@/lib/server/auth';
import { randomId } from '@/lib/server/crypto';
import { imageInfo } from '@/lib/server/image-info';
import { addMedia, listMedia } from '@/lib/server/invitations';
import { getPlatform } from '@/lib/server/platform';
import { editableInvitation } from '@/lib/server/request';

/**
 * Photo uploads for an invitation being edited. The editor resizes and re-encodes each photo
 * in the browser first (which also strips location data), so uploads are small JPEG/WebP
 * files; the server still checks the bytes, the size and the dimensions itself.
 *
 * Form fields: `invitation` (id), `private` ("1" for childhood photos), `file`.
 */

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_SIDE = 8000;
const MIN_SIDE = 64;
const MAX_PER_INVITATION = 80;

const fail = (status: number, message: string) => NextResponse.json({ error: message }, { status });

export async function POST(request: Request) {
  // Same-origin only (cookies are SameSite=Lax too; this also covers form posts).
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (!origin || !host || new URL(origin).host !== host) return fail(403, 'Forbidden');

  const length = Number(request.headers.get('content-length') ?? 0);
  if (length > MAX_BYTES + 64 * 1024) return fail(413, 'This photo is too large');

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, 'Upload failed');
  }
  const id = ((value) => (typeof value === 'string' ? value : ''))(form.get('invitation'));
  const file = form.get('file');
  const isPrivate = form.get('private') === '1';
  if (!(file instanceof File)) return fail(400, 'No photo received');
  if (file.size > MAX_BYTES) return fail(413, 'This photo is too large');

  const access = await editableInvitation(id);
  if (!access) return fail(403, 'Forbidden');

  const { db, media } = await getPlatform();
  if (!(await allow(db, `upload:${id}`, 300, 24 * 60 * 60 * 1000, Date.now()))) {
    return fail(429, 'Too many uploads today. Please try again tomorrow.');
  }
  if ((await listMedia(db, id)).length >= MAX_PER_INVITATION) {
    return fail(409, 'This invitation has reached its photo limit. Remove some photos first.');
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const info = imageInfo(bytes);
  if (!info) return fail(415, 'This file is not a photo we can use. Try a JPEG or PNG.');
  if (
    Math.max(info.width, info.height) > MAX_SIDE ||
    Math.min(info.width, info.height) < MIN_SIDE
  ) {
    return fail(422, 'This photo is too small or too large');
  }

  const key = `inv/${id}/${randomId(20)}.${info.extension}`;
  await media.put(key, bytes, { httpMetadata: { contentType: info.type } });
  await addMedia(db, {
    key,
    invitationId: id,
    contentType: info.type,
    width: info.width,
    height: info.height,
    private: isPrivate,
    bytes: bytes.byteLength,
    now: Date.now(),
  });
  return NextResponse.json({ key, width: info.width, height: info.height });
}
