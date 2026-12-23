'use server';

import { email as emailSchema } from '@everlune/invitation-core';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  type Draft,
  type DraftPortrait,
  draftMediaKeys,
  draftSchema,
  emptyDraft,
  readDraft,
} from '@/lib/editor/draft';
import { displayNameOf } from '@/lib/editor/to-invitation';
import { validateDraft, type FieldErrors } from '@/lib/editor/validate';
import {
  allow,
  createSession,
  deleteSession,
  issueLoginCode,
  normalizeEmail,
  verifyLoginCode,
} from '@/lib/server/auth';
import { randomToken, sha256 } from '@/lib/server/crypto';
import {
  checkSlug,
  claimInvitation,
  createInvitation,
  getInvitation,
  listMedia,
  publishInvitation,
  removeMedia,
  saveDraft,
  suggestSlug,
} from '@/lib/server/invitations';
import { getPlatform } from '@/lib/server/platform';
import { ensurePortrait } from '@/lib/server/portrait';
import type { SqlDatabase } from '@/lib/server/platform/types';
import {
  clearDraftCookie,
  clearSessionCookie,
  clientAddress,
  currentUser,
  draftCookie,
  editableInvitation,
  FIXTURE_IDS,
  sendLoginCode,
  sessionToken,
  setDraftCookie,
  setSessionCookie,
  signingSecret,
} from '@/lib/server/request';
import { pipeline } from '@/lib/pipeline';

/**
 * The editor's server actions. Every action re-checks who is asking (server actions are
 * public endpoints), validates its input and returns plain, serialisable results.
 */

const HOUR = 60 * 60 * 1000;

/** Starts a new invitation (or continues this browser's draft) and opens the editor. */
/**
 * Per-address limits. Without a proxy address header (local development, tests) every visitor
 * shares one loopback address, so the limit is skipped; Cloudflare always sends cf-connecting-ip.
 */
const LOCAL_ADDRESSES = new Set(['local', '::1', '127.0.0.1', '::ffff:127.0.0.1']);

const allowAddress = async (db: SqlDatabase, scope: string, limit: number) => {
  const address = await clientAddress();
  return LOCAL_ADDRESSES.has(address) || allow(db, `${scope}:${address}`, limit, HOUR, Date.now());
};

export async function startInvitation(formData: FormData): Promise<void> {
  const timeZone = ((value) => (typeof value === 'string' ? value : ''))(formData.get('timeZone'));
  const fresh = formData.get('fresh') === '1';
  const user = await currentUser();
  const existing = await draftCookie();
  if (!fresh && existing && (await editableInvitation(existing.id)))
    redirect(`/create/${existing.id}`);

  const { db } = await getPlatform();
  if (!(await allowAddress(db, 'start', 20))) {
    redirect('/create?busy=1');
  }
  const draft = emptyDraft(/^[A-Za-z_]+\/[A-Za-z_]+$/.test(timeZone) ? timeZone : undefined);
  if (user) {
    const id = await createInvitation(db, {
      draft,
      ownerId: user.id,
      editorKeyHash: null,
      now: Date.now(),
    });
    redirect(`/create/${id}`);
  }
  const key = randomToken();
  const id = await createInvitation(db, {
    draft,
    ownerId: null,
    editorKeyHash: await sha256(key),
    now: Date.now(),
  });
  await setDraftCookie(id, key);
  redirect(`/create/${id}`);
}

export type SaveResult =
  | { readonly ok: true; readonly savedAt: number }
  | { readonly ok: false; readonly reason: 'forbidden' | 'invalid' };

/** Autosave. Photos may only reference this invitation's own uploads. */
export async function saveDraftAction(id: string, input: unknown): Promise<SaveResult> {
  const access = await editableInvitation(id);
  if (!access) return { ok: false, reason: 'forbidden' };
  const parsed = draftSchema.safeParse(input);
  if (!parsed.success) return { ok: false, reason: 'invalid' };
  // The generated portrait belongs to the server: keep the stored one, whatever the editor sent.
  const stored = readDraft(access.invitation.draft).childhood.portrait;
  const childhood = { ...parsed.data.childhood };
  delete childhood.portrait;
  if (stored) childhood.portrait = stored;
  parsed.data.childhood = childhood;
  const keys = draftMediaKeys(parsed.data);
  if ([...keys.public, ...keys.private].some((key) => !key.startsWith(`inv/${id}/`))) {
    return { ok: false, reason: 'invalid' };
  }
  const now = Date.now();
  await saveDraft((await getPlatform()).db, id, parsed.data, now);
  return { ok: true, savedAt: now };
}

export type CodeRequestResult =
  { readonly ok: true } | { readonly ok: false; readonly message: string };

export async function requestCodeAction(rawEmail: string): Promise<CodeRequestResult> {
  const parsed = emailSchema.safeParse(normalizeEmail(rawEmail));
  if (!parsed.success) return { ok: false, message: 'Enter a valid email address' };
  const email = parsed.data;
  const { db } = await getPlatform();
  if (!(await allowAddress(db, 'code-ip', 20))) {
    return { ok: false, message: 'Too many attempts. Please try again in a little while.' };
  }
  const issued = await issueLoginCode(db, {
    email,
    secret: await signingSecret(),
    now: Date.now(),
  });
  if (!issued.ok) {
    return issued.reason === 'too-soon'
      ? { ok: false, message: 'We just sent you a code. Wait a few seconds before asking again.' }
      : { ok: false, message: 'Too many codes requested. Please try again in an hour.' };
  }
  try {
    await sendLoginCode(email, issued.code);
  } catch (error) {
    console.error(
      '[everlune] sign-in email failed',
      error instanceof Error ? error.message : error,
    );
    return { ok: false, message: 'We could not send the email. Please try again.' };
  }
  return { ok: true };
}

export type VerifyResult =
  { readonly ok: true; readonly email: string } | { readonly ok: false; readonly message: string };

/** Signs in and, if this browser has an anonymous draft, moves it to the account. */
export async function verifyCodeAction(rawEmail: string, code: string): Promise<VerifyResult> {
  const email = normalizeEmail(rawEmail);
  const { db } = await getPlatform();
  const result = await verifyLoginCode(db, {
    email,
    code: code.replace(/\s/g, ''),
    secret: await signingSecret(),
    now: Date.now(),
  });
  if (!result.ok) {
    return {
      ok: false,
      message:
        result.reason === 'invalid'
          ? 'That code is not right. Check the email and try again.'
          : 'That code has expired. Ask for a new one.',
    };
  }
  const draft = await draftCookie();
  if (draft) {
    const access = await editableInvitation(draft.id);
    if (access?.viaEditorKey) await claimInvitation(db, draft.id, result.user.id);
    await clearDraftCookie();
  }
  await setSessionCookie(await createSession(db, result.user.id, Date.now()));
  return { ok: true, email: result.user.email };
}

export async function signOutAction(): Promise<void> {
  const token = await sessionToken();
  if (token) await deleteSession((await getPlatform()).db, token);
  await clearSessionCookie();
  redirect('/create');
}

export type SlugResult =
  { readonly ok: true; readonly slug: string } | { readonly ok: false; readonly message: string };

const SLUG_MESSAGES = {
  format: 'Use 3–48 lowercase letters, numbers and dashes',
  reserved: 'That link is reserved. Try another.',
  taken: 'That link is already taken. Try another.',
} as const;

/** A link suggestion from the couple's names, or the invitation's existing link. */
export async function suggestSlugAction(id: string): Promise<SlugResult> {
  const access = await editableInvitation(id);
  if (!access) return { ok: false, message: 'Not allowed' };
  if (access.invitation.slug) return { ok: true, slug: access.invitation.slug };
  const draft = readDraft(access.invitation.draft);
  const slug = await suggestSlug(
    (await getPlatform()).db,
    [displayNameOf(draft.bride), displayNameOf(draft.groom)],
    { exceptId: id, fixtureIds: FIXTURE_IDS },
  );
  return { ok: true, slug };
}

export async function checkSlugAction(id: string, slug: string): Promise<SlugResult> {
  const access = await editableInvitation(id);
  if (!access) return { ok: false, message: 'Not allowed' };
  const problem = await checkSlug((await getPlatform()).db, slug, {
    exceptId: id,
    fixtureIds: FIXTURE_IDS,
  });
  return problem ? { ok: false, message: SLUG_MESSAGES[problem] } : { ok: true, slug };
}

/** What happened to the childhood portrait while publishing. */
export type PortraitResult =
  | { readonly status: 'none' }
  | { readonly status: 'ready'; readonly portrait: DraftPortrait }
  | { readonly status: 'failed'; readonly message: string };

export type PublishResult =
  | {
      readonly ok: true;
      readonly slug: string;
      readonly url: string;
      readonly portrait: PortraitResult;
    }
  | { readonly ok: false; readonly reason: 'sign-in' }
  | { readonly ok: false; readonly reason: 'invalid'; readonly errors: FieldErrors }
  | { readonly ok: false; readonly reason: 'slug'; readonly message: string }
  | { readonly ok: false; readonly reason: 'forbidden' | 'error'; readonly message: string };

/**
 * Publishes the saved draft at `slug` (fixed after the first publish). Requires an account.
 * Photo dimensions are taken from the uploads themselves, never from the draft.
 */
export async function publishAction(
  id: string,
  requestedSlug: string,
  today: string,
): Promise<PublishResult> {
  const user = await currentUser();
  if (!user) return { ok: false, reason: 'sign-in' };
  const access = await editableInvitation(id);
  if (!access)
    return { ok: false, reason: 'forbidden', message: 'You cannot publish this invitation.' };
  const { db, media } = await getPlatform();
  if (access.viaEditorKey) await claimInvitation(db, id, user.id);

  const slug = access.invitation.slug ?? requestedSlug;
  const problem = await checkSlug(db, slug, { exceptId: id, fixtureIds: FIXTURE_IDS });
  if (problem) return { ok: false, reason: 'slug', message: SLUG_MESSAGES[problem] };

  // Trust only uploads recorded for this invitation; correct dimensions from the record.
  const uploads = new Map((await listMedia(db, id)).map((item) => [item.key, item]));
  const draft: Draft = structuredClone(readDraft(access.invitation.draft));
  const fix = <T extends { key: string; width: number; height: number }>(photo: T | undefined) => {
    const upload = photo && uploads.get(photo.key);
    if (!photo || !upload || upload.private) return undefined;
    return { ...photo, width: upload.width, height: upload.height };
  };
  draft.hero.photo = fix(draft.hero.photo);
  draft.couple.bridePhoto = fix(draft.couple.bridePhoto);
  draft.couple.groomPhoto = fix(draft.couple.groomPhoto);
  draft.story.milestones = draft.story.milestones.map((m) => ({ ...m, photo: fix(m.photo) }));
  draft.gallery = draft.gallery.flatMap((photo) => fix(photo) ?? []);

  // The couple as children, created from the childhood photos (or reused: same photos).
  const outcome = await ensurePortrait({ db, media }, id, draft, uploads);
  if (outcome.status === 'ready') {
    draft.childhood.portrait = outcome.portrait;
    if (outcome.created) {
      // Re-read: the editor may have saved changes while the portrait was being made.
      const latest = await getInvitation(db, id);
      const stored = readDraft(latest?.draft ?? access.invitation.draft);
      stored.childhood.portrait = outcome.portrait;
      await saveDraft(db, id, stored, Date.now());
    }
  } else {
    delete draft.childhood.portrait;
  }
  const portrait: PortraitResult =
    outcome.status === 'ready' ? { status: 'ready', portrait: outcome.portrait } : outcome;

  const today_ = /^\d{4}-\d{2}-\d{2}$/.test(today) ? today : undefined;
  const { errors, invitation } = validateDraft(draft, {
    id: slug,
    ...(today_ ? { today: today_ } : {}),
  });
  if (!invitation) return { ok: false, reason: 'invalid', errors };
  const prepared = pipeline.prepareContext(invitation);
  if (!prepared.ok) {
    console.error('[everlune] publish failed', {
      id,
      code: prepared.error.code,
      message: prepared.error.message,
    });
    return { ok: false, reason: 'error', message: 'Something went wrong. Please try again.' };
  }

  try {
    await publishInvitation(db, { id, slug, document: invitation, now: Date.now() });
  } catch {
    return { ok: false, reason: 'slug', message: SLUG_MESSAGES.taken };
  }

  // Photos no longer used anywhere in the draft are deleted.
  const keep = new Set([
    ...draftMediaKeys(draft).public,
    ...(outcome.status === 'ready' ? [outcome.portrait.key] : []),
    ...draftMediaKeys(readDraft(access.invitation.draft)).private,
  ]);
  const unused = [...uploads.keys()].filter((key) => !keep.has(key));
  if (unused.length > 0) {
    await media.delete(unused);
    await removeMedia(db, unused);
  }

  revalidatePath(`/i/${slug}`);
  revalidatePath(`/i/${slug}/calendar.ics`);
  revalidatePath('/account');
  return { ok: true, slug, url: `/i/${slug}`, portrait };
}
