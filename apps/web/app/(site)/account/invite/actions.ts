'use server';

import { GUEST_NAME_MAX } from '@everlune/invitation-react/guest-name';
import type { CardSource, GuestInvitation } from '@/lib/invite/card';
import { cleanGuestName } from '@/lib/invite/guest-name';
import type { Ink } from '@/lib/invite/ink';
import type { Words } from '@/lib/language';
import { loadInvitation } from '@/lib/pipeline';
import { allow } from '@/lib/server/auth';
import {
  cardSource,
  createGuestInvitation,
  deleteGuestInvitation,
  markShared,
  parseInk,
  saveInk,
} from '@/lib/server/guest-invitations';
import { getPlatform } from '@/lib/server/platform';
import { publishedSlug } from '@/lib/server/request';

/** Personal invitations: every action checks again that the couple owns a published invitation. */

const DAY_MS = 24 * 60 * 60 * 1000;
const CREATED_PER_DAY = 400;

const SIGNED_OUT: Words = {
  en: 'You are signed out. Sign in again to continue.',
  ar: 'انتهت جلستك. سجّل الدخول من جديد للمتابعة.',
};

type CreateGuestResult =
  | { readonly ok: true; readonly guest: GuestInvitation; readonly existed: boolean }
  | { readonly ok: false; readonly message: Words };

/** Signs an invitation for a guest. `replaces`: the code of one whose name was wrong. */
export async function createGuestAction(
  id: string,
  rawName: string,
  replaces?: string,
): Promise<CreateGuestResult> {
  if (!(await publishedSlug(id))) return { ok: false, message: SIGNED_OUT };
  const name = typeof rawName === 'string' ? cleanGuestName(rawName.slice(0, 400)) : '';
  if (!name) {
    return {
      ok: false,
      message: {
        en: `Enter your guest’s name, up to ${String(GUEST_NAME_MAX)} characters.`,
        ar: `اكتب اسم ضيفك، بحد أقصى ${String(GUEST_NAME_MAX)} حرفًا.`,
      },
    };
  }
  const platform = await getPlatform();
  const now = Date.now();
  if (!(await allow(platform.db, `guest-invitation:${id}`, CREATED_PER_DAY, DAY_MS, now))) {
    return {
      ok: false,
      message: {
        en: 'That is a lot of invitations for one day. Try again tomorrow.',
        ar: 'هذا عدد كبير من الدعوات في يوم واحد. حاول مرة أخرى غدًا.',
      },
    };
  }
  const created = await createGuestInvitation(platform, {
    invitationId: id,
    name,
    now,
    ...(typeof replaces === 'string' ? { replaces } : {}),
  });
  return created
    ? { ok: true, ...created }
    : {
        ok: false,
        message: {
          en: 'You have reached the limit of personal invitations. Remove one to add another.',
          ar: 'بلغت الحد الأقصى للدعوات الشخصية. احذف واحدة لتضيف غيرها.',
        },
      };
}

/** The couple shared or copied a guest's invitation, so their list can say so. */
export async function markSharedAction(id: string, code: string): Promise<void> {
  if (typeof code !== 'string' || !(await publishedSlug(id))) return;
  await markShared((await getPlatform()).db, { invitationId: id, code, now: Date.now() });
}

export async function removeGuestAction(id: string, code: string): Promise<boolean> {
  if (!(await publishedSlug(id)) || typeof code !== 'string') return false;
  return deleteGuestInvitation(await getPlatform(), id, code);
}

/** Saves the couple's signature (null: their names in script). Returns what photos show now. */
export async function saveInkAction(id: string, input: Ink | null): Promise<CardSource | null> {
  const slug = await publishedSlug(id);
  const ink = input === null ? null : parseInk(input);
  if (!slug || (input !== null && !ink)) return null;
  await saveInk((await getPlatform()).db, id, ink);
  const result = await loadInvitation(slug);
  return result.ok ? cardSource(result.value.context, ink) : null;
}
