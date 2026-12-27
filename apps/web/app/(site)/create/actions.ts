'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { CODE_COOKIE, readSource, SOURCE_COOKIE } from '@/lib/attribution';
import {
  currentPortrait,
  type Draft,
  draftMediaKeys,
  draftSchema,
  portraitSource,
  readDraft,
} from '@/lib/editor/draft';
import { giftAiFromEnv, suggestGifts } from '@/lib/ai/gift-ideas';
import { displayNameOf } from '@/lib/editor/to-invitation';
import { validateDraft, type FieldErrors } from '@/lib/editor/validate';
import { deleteSession } from '@/lib/server/auth';
import { type CheckoutSession, startCheckout } from '@/lib/server/checkout';
import { writeGiftLists } from '@/lib/server/gift-lists';
import {
  checkSlug,
  getInvitation,
  listMedia,
  publishInvitation,
  removeMedia,
  saveDraft,
  suggestSlug,
} from '@/lib/server/invitations';
import { getPlatform } from '@/lib/server/platform';
import { type PortraitResult, wantsPortrait } from '@/lib/server/portrait';
import {
  clearSessionCookie,
  currentUser,
  editableInvitation,
  FIXTURE_IDS,
  sessionToken,
} from '@/lib/server/request';
import { pipeline } from '@/lib/pipeline';
import { LOOK_COOKIE, parseLook } from '@/lib/showcase-templates';

/**
 * The editor's server actions. Every action re-checks who is asking (server actions are
 * public endpoints), validates its input and returns plain, serialisable results.
 */

/**
 * Opens the payment for a new invitation (or resumes the one in progress). The browser's time
 * zone becomes the new invitation's default, and it starts in the design of the example they came
 * from. `referral`: omitted keeps the open payment's code, '' removes it, anything else applies
 * that code.
 */
export async function startCheckoutAction(
  timeZone: string,
  referral?: string,
): Promise<CheckoutSession> {
  const user = await currentUser();
  if (!user) redirect('/sign-in?next=/checkout');
  const zone = /^[A-Za-z_]+(?:\/[A-Za-z0-9_+-]+)+$/.test(timeZone) ? timeZone : undefined;
  const jar = await cookies();
  const [template, mood] = (jar.get(LOOK_COOKIE)?.value ?? '').split('.');
  const look = parseLook(template, mood);
  // Once they apply or remove a code themselves, the link's code no longer has a say.
  const suggested = jar.get(CODE_COOKIE)?.value;
  if (referral !== undefined && suggested) jar.delete(CODE_COOKIE);
  return startCheckout(user, {
    suggested,
    source: readSource(jar.get(SOURCE_COOKIE)?.value),
    ...(zone ? { timeZone: zone } : {}),
    ...(look ? { look } : {}),
    ...(typeof referral === 'string' ? { referral: referral.slice(0, 64) } : {}),
  });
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
  // The generated portrait belongs to the server: keep what is stored, whatever the editor sent.
  const stored = readDraft(access.invitation.draft).childhood;
  const childhood = { ...parsed.data.childhood };
  delete childhood.portrait;
  delete childhood.awaited;
  if (stored.portrait) childhood.portrait = stored.portrait;
  if (stored.awaited) childhood.awaited = stored.awaited;
  parsed.data.childhood = childhood;
  const keys = draftMediaKeys(parsed.data);
  if ([...keys.public, ...keys.private].some((key) => !key.startsWith(`inv/${id}/`))) {
    return { ok: false, reason: 'invalid' };
  }
  const now = Date.now();
  await saveDraft((await getPlatform()).db, id, parsed.data, now);
  return { ok: true, savedAt: now };
}

/** Signs out and stays: for pages that anyone may see. */
export async function signOutHereAction(): Promise<void> {
  const token = await sessionToken();
  if (token) await deleteSession((await getPlatform()).db, token);
  await clearSessionCookie();
}

export async function signOutAction(): Promise<void> {
  await signOutHereAction();
  // The page says so (components/SignedOutToast.tsx).
  redirect('/create?signed-out=1');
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

export type PublishResult =
  | {
      readonly ok: true;
      readonly slug: string;
      readonly url: string;
      /** `pending`: the editor asks for it next (app/api/portrait). */
      readonly portrait: PortraitResult;
    }
  | { readonly ok: false; readonly reason: 'invalid'; readonly errors: FieldErrors }
  | { readonly ok: false; readonly reason: 'slug'; readonly message: string }
  | { readonly ok: false; readonly reason: 'forbidden' | 'error'; readonly message: string };

/**
 * Publishes the saved draft at `slug` (fixed after the first publish). Only the paid
 * invitation's owner may. Photo dimensions are taken from the uploads, never from the draft.
 * Nothing slow happens here: gift ideas and clearing up follow once the couple has their answer.
 */
export async function publishAction(
  id: string,
  requestedSlug: string,
  today: string,
): Promise<PublishResult> {
  const access = await editableInvitation(id);
  if (!access) {
    return {
      ok: false,
      reason: 'forbidden',
      message: 'You are signed out. Sign in again to publish your invitation.',
    };
  }
  const { db, media } = await getPlatform();

  const slug = access.invitation.slug ?? requestedSlug;
  const [problem, photos] = await Promise.all([
    // A link never changes once it is taken, so there is nothing to check again.
    access.invitation.slug ? null : checkSlug(db, slug, { exceptId: id, fixtureIds: FIXTURE_IDS }),
    listMedia(db, id),
  ]);
  if (problem) return { ok: false, reason: 'slug', message: SLUG_MESSAGES[problem] };

  // Trust only uploads recorded for this invitation; correct dimensions from the record.
  const uploads = new Map(photos.map((item) => [item.key, item]));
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

  // The couple as children: a portrait of the same photos is used again, a new one comes later.
  const painted = currentPortrait(draft);
  const ready = painted && uploads.get(painted.key)?.private === false;
  if (!ready) delete draft.childhood.portrait;
  const portrait: PortraitResult = ready
    ? { status: 'ready', portrait: painted }
    : { status: wantsPortrait(draft) ? 'pending' : 'none' };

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

  // Remembered until it is painted, so the editor can carry on if this visit ends first.
  const stored = readDraft(access.invitation.draft);
  const awaited = portrait.status === 'pending' ? portraitSource(stored) : undefined;
  const remember = async () => {
    if (stored.childhood.awaited === awaited) return;
    delete stored.childhood.awaited;
    if (awaited) stored.childhood.awaited = awaited;
    await saveDraft(db, id, stored, Date.now()).catch((error: unknown) => {
      console.error('[everlune] awaited portrait not remembered', id, error);
    });
  };
  try {
    await Promise.all([
      publishInvitation(db, { id, slug, document: invitation, now: Date.now() }),
      remember(),
    ]);
  } catch {
    return { ok: false, reason: 'slug', message: SLUG_MESSAGES.taken };
  }

  // Photos no longer used anywhere in the draft are deleted.
  const keep = new Set([
    ...draftMediaKeys(draft).public,
    ...(ready ? [painted.key] : []),
    ...draftMediaKeys(stored).private,
  ]);
  const unused = [...uploads.keys()].filter((key) => !keep.has(key));
  const ai = giftAiFromEnv();
  after(async () => {
    if (unused.length === 0) return;
    // Read again: a portrait may have joined the draft since.
    const latest = readDraft((await getInvitation(db, id))?.draft);
    const joined = new Set(draftMediaKeys(latest).public);
    const gone = unused.filter((key) => !joined.has(key));
    if (gone.length === 0) return;
    await media.delete(gone);
    await removeMedia(db, gone);
  });
  if (ai) {
    after(() =>
      writeGiftLists(db, { id, invitation }, (gift) => suggestGifts(gift, ai), Date.now()),
    );
  }

  revalidatePath(`/i/${slug}`);
  revalidatePath(`/i/${slug}/calendar.ics`);
  revalidatePath('/account');
  return { ok: true, slug, url: `/i/${slug}`, portrait };
}
