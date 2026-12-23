import 'server-only';
import { BROKEN_INVITATION, SAMPLES } from '@everlune/fixtures';
import { cookies, headers } from 'next/headers';
import { cache } from 'react';
import { authSecret, SESSION_TTL_MS, type User, userForSession } from './auth';
import { safeEqual, sha256 } from './crypto';
import { getInvitation, type InvitationRecord } from './invitations';
import { loginCodeMail, mailIsLocal, sendMail } from './mail';
import { getPlatform } from './platform';

/**
 * Who is asking, and what they may edit. Two kinds of editor:
 *  - a signed-in account (session cookie), which owns its invitations;
 *  - an anonymous visitor building a draft, identified by the draft's editor key (cookie),
 *    until they sign in to publish and the draft moves to their account.
 */

export const SESSION_COOKIE = 'everlune_session';
export const DRAFT_COOKIE = 'everlune_draft';
const DRAFT_TTL_S = 30 * 24 * 60 * 60;

/** Link ids that belong to the built-in samples. */
export const FIXTURE_IDS: ReadonlySet<string> = new Set([
  ...SAMPLES.map((sample) => sample.invitation.id),
  BROKEN_INVITATION.id,
]);

/** Cookies are `Secure` whenever the request reached us over https (directly or via a proxy). */
const secureRequest = async (): Promise<boolean> => {
  const list = await headers();
  const proto = list.get('x-forwarded-proto')?.split(',')[0]?.trim();
  return proto === 'https';
};

const cookieOptions = async (maxAge: number) => ({
  httpOnly: true,
  secure: await secureRequest(),
  sameSite: 'lax' as const,
  path: '/',
  maxAge,
});

export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const { db } = await getPlatform();
  return userForSession(db, token, Date.now());
});

export const setSessionCookie = async (token: string): Promise<void> => {
  (await cookies()).set(SESSION_COOKIE, token, await cookieOptions(SESSION_TTL_MS / 1000));
};

export const sessionToken = async (): Promise<string | undefined> =>
  (await cookies()).get(SESSION_COOKIE)?.value;

export const clearSessionCookie = async (): Promise<void> => {
  (await cookies()).delete(SESSION_COOKIE);
};

/** The anonymous draft in this browser, as `{ id, key }`. */
export const draftCookie = async (): Promise<{ id: string; key: string } | undefined> => {
  const value = (await cookies()).get(DRAFT_COOKIE)?.value;
  const match = value ? /^([a-z0-9]{8,32})\.([\w-]{20,64})$/.exec(value) : null;
  return match?.[1] && match[2] ? { id: match[1], key: match[2] } : undefined;
};

export const setDraftCookie = async (id: string, key: string): Promise<void> => {
  (await cookies()).set(DRAFT_COOKIE, `${id}.${key}`, await cookieOptions(DRAFT_TTL_S));
};

export const clearDraftCookie = async (): Promise<void> => {
  (await cookies()).delete(DRAFT_COOKIE);
};

export interface Access {
  readonly invitation: InvitationRecord;
  readonly user: User | null;
  /** True when access comes from the anonymous editor key (not yet claimed by an account). */
  readonly viaEditorKey: boolean;
}

/** The invitation if this request may edit it, else null. */
export const editableInvitation = cache(async (id: string): Promise<Access | null> => {
  if (!/^[a-z0-9]{8,32}$/.test(id)) return null;
  const { db } = await getPlatform();
  const invitation = await getInvitation(db, id);
  if (!invitation) return null;
  const user = await currentUser();
  if (invitation.ownerId) {
    return user?.id === invitation.ownerId ? { invitation, user, viaEditorKey: false } : null;
  }
  const draft = await draftCookie();
  if (draft?.id !== id || !invitation.editorKeyHash) return null;
  return safeEqual(await sha256(draft.key), invitation.editorKeyHash)
    ? { invitation, user, viaEditorKey: true }
    : null;
});

/** The client's address, for rate limits (Cloudflare, then generic proxies). */
export const clientAddress = async (): Promise<string> => {
  const list = await headers();
  return (
    list.get('cf-connecting-ip') ??
    list.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    list.get('x-real-ip') ??
    'local'
  );
};

/** Sends the sign-in code (see ./mail for how email is delivered). */
export const sendLoginCode = (email: string, code: string): Promise<void> =>
  sendMail(loginCodeMail(email, code));

/** True when sign-in emails go to the local outbox (shown as a hint in the editor). */
export const usesLocalOutbox = (): Promise<boolean> => mailIsLocal();

export const signingSecret = async (): Promise<string> =>
  authSecret((await getPlatform()).db, process.env['EVERLUNE_AUTH_SECRET']);
