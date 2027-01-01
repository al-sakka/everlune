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
import { dateIn } from '@/lib/editor/dates';
import { giftAiFromEnv, suggestGifts } from '@/lib/ai/gift-ideas';
import {
  type CoupleFullNames,
  currentDraft,
  editingClosed,
  lockedNames,
  withLockedNames,
} from '@/lib/editor/edit-rules';
import { displayNameOf } from '@/lib/editor/to-invitation';
import { validateDraft, type FieldErrors } from '@/lib/editor/validate';
import type { Words } from '@/lib/language';
import { deleteSession } from '@/lib/server/auth';
import { type CheckoutSession, startCheckout } from '@/lib/server/checkout';
import { writeGiftLists } from '@/lib/server/gift-lists';
import {
  checkSlug,
  listMedia,
  publishInvitation,
  removeUnusedMedia,
  saveDraft,
  suggestSlug,
  withdrawPromotion,
} from '@/lib/server/invitations';
import { requestLanguage } from '@/lib/server/language';
import { getPlatform } from '@/lib/server/platform';
import { signOutEverywhere } from '@/lib/server/remembered-devices';
import { joinFinishedPortrait, type PortraitResult, wantsPortrait } from '@/lib/server/portrait';
import {
  clearSessionCookie,
  currentUser,
  editableInvitation,
  FIXTURE_IDS,
  forgetThisDevice,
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
 * zone and the site's language become the new invitation's defaults, and it starts in the design of
 * the example they came from. `referral`: omitted keeps the open payment's code, '' removes it, anything else applies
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
    language: await requestLanguage(),
    ...(zone ? { timeZone: zone } : {}),
    ...(look ? { look } : {}),
    ...(typeof referral === 'string' ? { referral: referral.slice(0, 64) } : {}),
  });
}

export type SaveResult =
  | {
      readonly ok: true;
      readonly savedAt: number;
      /** Photos that no longer exist: the saved draft has lost them. */
      readonly gone: readonly string[];
      /** The names it was saved with, once they are locked. */
      readonly names: CoupleFullNames | null;
    }
  | { readonly ok: false; readonly reason: 'forbidden' | 'invalid' | 'closed' };

/** Autosave. Photos may only reference this invitation's own uploads. */
export async function saveDraftAction(id: string, input: unknown): Promise<SaveResult> {
  const access = await editableInvitation(id);
  if (!access) return { ok: false, reason: 'forbidden' };
  const now = Date.now();
  if (editingClosed(access.invitation, now)) return { ok: false, reason: 'closed' };
  const parsed = draftSchema.safeParse(input);
  if (!parsed.success) return { ok: false, reason: 'invalid' };
  const keys = draftMediaKeys(parsed.data);
  if ([...keys.public, ...keys.private].some((key) => !key.startsWith(`inv/${id}/`))) {
    return { ok: false, reason: 'invalid' };
  }
  const names = lockedNames(access.invitation, now);
  const draft = withLockedNames(parsed.data, names);
  const gone = await saveDraft((await getPlatform()).db, id, draft, now);
  return { ok: true, savedAt: now, gone, names };
}

/** Stops the use of an invitation in our ads, from the page that replaces a closed editor. */
export async function withdrawPromotionAction(id: string): Promise<boolean> {
  if (!(await editableInvitation(id))) return false;
  await withdrawPromotion((await getPlatform()).db, id, Date.now());
  return true;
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

/** Signs out, and this browser needs a code again. */
export async function forgetDeviceAction(): Promise<void> {
  await forgetThisDevice((await getPlatform()).db);
  await signOutAction();
}

/** Signs out here and on every other device, all of which need a code again. */
export async function signOutEverywhereAction(): Promise<void> {
  const user = await currentUser();
  const { db } = await getPlatform();
  if (user) await signOutEverywhere(db, user.id);
  await forgetThisDevice(db);
  await signOutAction();
}

export type SlugResult =
  { readonly ok: true; readonly slug: string } | { readonly ok: false; readonly message: Words };

const SLUG_MESSAGES = {
  format: {
    en: 'Use 3–48 lowercase letters, numbers and dashes',
    ar: 'استخدم من 3 إلى 48 من الحروف الإنجليزية الصغيرة والأرقام والشرطات',
  },
  reserved: { en: 'That link is reserved. Try another.', ar: 'هذا الرابط محجوز. جرّب غيره.' },
  taken: {
    en: 'That link is already taken. Try another.',
    ar: 'هذا الرابط مستخدم بالفعل. جرّب غيره.',
  },
} as const satisfies Record<string, Words>;

/** A link suggestion from the couple's names, or the invitation's existing link. */
export async function suggestSlugAction(id: string): Promise<SlugResult> {
  const access = await editableInvitation(id);
  if (!access) return { ok: false, message: { en: 'Not allowed', ar: 'غير مسموح' } };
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
  if (!access) return { ok: false, message: { en: 'Not allowed', ar: 'غير مسموح' } };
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
  | { readonly ok: false; readonly reason: 'slug'; readonly message: Words }
  | { readonly ok: false; readonly reason: 'forbidden' | 'error'; readonly message: Words };

/**
 * Publishes the saved draft at `slug` (fixed after the first publish). Only the paid
 * invitation's owner may. Photo dimensions are taken from the uploads, never from the draft.
 * Nothing slow happens here: gift ideas and clearing up follow once the couple has their answer.
 */
export async function publishAction(id: string, requestedSlug: string): Promise<PublishResult> {
  const access = await editableInvitation(id);
  if (!access) {
    return {
      ok: false,
      reason: 'forbidden',
      message: {
        en: 'You are signed out. Sign in again to publish your invitation.',
        ar: 'انتهى تسجيل دخولك. سجّل الدخول من جديد لنشر دعوتك.',
      },
    };
  }
  const now = Date.now();
  if (editingClosed(access.invitation, now)) {
    return {
      ok: false,
      reason: 'forbidden',
      message: {
        en: 'Your wedding day has passed, so this invitation can no longer be changed.',
        ar: 'مضى يوم زفافكما، فلم يعد بالإمكان تعديل هذه الدعوة.',
      },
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
  const draft: Draft = structuredClone(currentDraft(access.invitation, now));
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

  const { errors, invitation } = validateDraft(draft, {
    id: slug,
    today: dateIn(draft.event.timeZone, now),
  });
  if (!invitation) return { ok: false, reason: 'invalid', errors };
  const prepared = pipeline.prepareContext(invitation);
  if (!prepared.ok) {
    console.error('[everlune] publish failed', {
      id,
      code: prepared.error.code,
      message: prepared.error.message,
    });
    return {
      ok: false,
      reason: 'error',
      message: { en: 'Something went wrong. Please try again.', ar: 'حدث خطأ ما. حاول مرة أخرى.' },
    };
  }

  // The portrait opens the story: without one there is no place for it.
  const hasStory = invitation.sections.some(({ type }) => type === 'story');
  let portrait: PortraitResult = { status: 'none' };
  if (hasStory && ready) portrait = { status: 'ready', portrait: painted };
  else if (hasStory && wantsPortrait(draft)) portrait = { status: 'pending' };

  // Remembered until it is painted, so the editor can carry on if this visit ends first.
  const awaited = portrait.status === 'pending' ? portraitSource(draft) : undefined;
  try {
    await publishInvitation(db, { id, slug, document: invitation, awaited, now });
  } catch {
    return { ok: false, reason: 'slug', message: SLUG_MESSAGES.taken };
  }
  if (awaited !== undefined) {
    // An earlier publish's portrait may have been finished while this one was being prepared.
    const finished = await joinFinishedPortrait(db, id, awaited).catch((error: unknown) => {
      console.error('[everlune] portrait not joined', id, error);
      return undefined;
    });
    if (finished) portrait = { status: 'ready', portrait: finished };
  }

  // Photos no longer used anywhere in the draft are deleted.
  const keep = new Set([
    ...draftMediaKeys(draft).public,
    ...(ready ? [painted.key] : []),
    ...draftMediaKeys(draft).private,
  ]);
  const unused = [...uploads.keys()].filter((key) => !keep.has(key));
  const ai = giftAiFromEnv();
  after(() => removeUnusedMedia({ db, media }, id, unused));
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
