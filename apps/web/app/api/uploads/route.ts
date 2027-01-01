import type { Words } from '@/lib/language';
import { NextResponse } from 'next/server';
import { editingClosed } from '@/lib/editor/edit-rules';
import { allow } from '@/lib/server/auth';
import { randomId } from '@/lib/server/crypto';
import { imageInfo } from '@/lib/server/image-info';
import { addMedia, listMedia } from '@/lib/server/invitations';
import { getPlatform } from '@/lib/server/platform';
import { editableInvitation, isSameOrigin } from '@/lib/server/request';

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

const fail = (status: number, message: Words) => NextResponse.json({ error: message }, { status });

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, { en: 'Forbidden', ar: 'غير مسموح' });

  const length = Number(request.headers.get('content-length') ?? 0);
  if (length > MAX_BYTES + 64 * 1024)
    return fail(413, { en: 'This photo is too large', ar: 'حجم هذه الصورة كبير جدًا' });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, { en: 'Upload failed', ar: 'فشل رفع الصورة' });
  }
  const id = ((value) => (typeof value === 'string' ? value : ''))(form.get('invitation'));
  const file = form.get('file');
  const isPrivate = form.get('private') === '1';
  if (!(file instanceof File))
    return fail(400, { en: 'No photo received', ar: 'لم تصلنا أي صورة' });
  if (file.size > MAX_BYTES)
    return fail(413, { en: 'This photo is too large', ar: 'حجم هذه الصورة كبير جدًا' });

  const access = await editableInvitation(id);
  if (!access) return fail(403, { en: 'Forbidden', ar: 'غير مسموح' });
  if (editingClosed(access.invitation, Date.now())) {
    return fail(403, {
      en: 'This invitation can no longer be changed',
      ar: 'لم يعد بالإمكان تعديل هذه الدعوة',
    });
  }

  const { db, media } = await getPlatform();
  if (!(await allow(db, `upload:${id}`, 300, 24 * 60 * 60 * 1000, Date.now()))) {
    return fail(429, {
      en: 'Too many uploads today. Please try again tomorrow.',
      ar: 'رفعت صورًا كثيرة اليوم. حاول مرة أخرى غدًا.',
    });
  }
  if ((await listMedia(db, id)).length >= MAX_PER_INVITATION) {
    return fail(409, {
      en: 'This invitation has reached its photo limit. Remove some photos first.',
      ar: 'بلغت هذه الدعوة الحد الأقصى من الصور. احذف بعض الصور أولًا.',
    });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const info = imageInfo(bytes);
  if (!info)
    return fail(415, {
      en: 'This file is not a photo we can use. Try a JPEG or PNG.',
      ar: 'لا يمكننا استخدام هذا الملف كصورة. جرّب JPEG أو PNG.',
    });
  if (
    Math.max(info.width, info.height) > MAX_SIDE ||
    Math.min(info.width, info.height) < MIN_SIDE
  ) {
    return fail(422, {
      en: 'This photo is too small or too large',
      ar: 'هذه الصورة صغيرة جدًا أو كبيرة جدًا',
    });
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
