import 'server-only';
import { BROKEN_INVITATION, SAMPLES } from '@everlune/fixtures';
import { cookies, headers } from 'next/headers';
import { after } from 'next/server';
import { cache } from 'react';
import { LOOK_COOKIE, parseLook } from '../showcase-templates';
import {
  createSession,
  deleteSession,
  renewSession,
  SESSION_TTL_MS,
  type User,
  userForSession,
} from './auth';
import { emailFromEnv, sendEmail } from './email';
import { getInvitation, type InvitationRecord } from './invitations';
import { getPlatform } from './platform';
import type { SqlDatabase } from './platform/types';
import { requestLanguage } from './language';
import { sendWelcome } from './welcome';
import { forgetDevice, REMEMBER_MS, rememberDevice, rememberedUntil } from './remembered-devices';

/**
 * Who is asking, and what they may edit: a signed-in account (session cookie) may edit the
 * invitations it owns once they are paid for.
 */

const SESSION_COOKIE = 'everlune_session';
/** This browser's attempt to sign in by email (./email-codes). */
export const CODE_COOKIE = 'everlune_code';

/** This browser's secret, when it signs in without codes (./remembered-devices). */
const DEVICE_COOKIE = 'everlune_device';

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

export const cookieOptions = async (maxAge: number) => ({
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

const setSessionCookie = async (token: string): Promise<void> => {
  (await cookies()).set(SESSION_COOKIE, token, await cookieOptions(SESSION_TTL_MS / 1000));
};

export const sessionToken = async (): Promise<string | undefined> =>
  (await cookies()).get(SESSION_COOKIE)?.value;

/** Once their page is on its way: a first sign-in is welcomed by email. */
const welcomeAfter = async (db: SqlDatabase, user: User, now: number) => {
  const config = emailFromEnv();
  if (!config) return;
  const [template, mood] = ((await cookies()).get(LOOK_COOKIE)?.value ?? '').split('.');
  const look = parseLook(template, mood);
  const language = await requestLanguage();
  after(() =>
    sendWelcome(db, { user, look, language, now, send: (email) => sendEmail(config, email) }).catch(
      (error: unknown) => {
        console.error('[everlune] welcome failed', error instanceof Error ? error.message : '');
      },
    ),
  );
};

/** Signs this browser in. Always a fresh session (no fixation); the previous one, if any, ends. */
export const startSession = async (db: SqlDatabase, user: User, now: number) => {
  const previous = await sessionToken();
  if (previous) await deleteSession(db, previous);
  await setSessionCookie(await createSession(db, user.id, now));
  await welcomeAfter(db, user, now);
};

/** This visit keeps them signed in for another 30 days. Only where cookies can be set. */
export const keepSignedIn = async (): Promise<void> => {
  const token = await sessionToken();
  if (!token) return;
  const { db } = await getPlatform();
  if (await renewSession(db, token, Date.now())) await setSessionCookie(token);
};

export const clearSessionCookie = async (): Promise<void> => {
  (await cookies()).delete(SESSION_COOKIE);
};

export const deviceToken = async (): Promise<string | undefined> =>
  (await cookies()).get(DEVICE_COOKIE)?.value;

/** From now on this browser signs in to this account without a code. */
export const rememberThisDevice = async (
  db: SqlDatabase,
  userId: string,
  now: number,
): Promise<void> => {
  const token = await rememberDevice(db, { userId, previous: await deviceToken(), now });
  (await cookies()).set(DEVICE_COOKIE, token, await cookieOptions(REMEMBER_MS / 1000));
};

/** Until when this browser is remembered for this account; undefined when it is not. */
export const thisDeviceUntil = async (
  db: SqlDatabase,
  userId: string,
): Promise<number | undefined> => {
  const token = await deviceToken();
  return token ? rememberedUntil(db, { token, userId, now: Date.now() }) : undefined;
};

export const forgetThisDevice = async (db: SqlDatabase): Promise<void> => {
  const token = await deviceToken();
  if (token) await forgetDevice(db, token);
  (await cookies()).delete(DEVICE_COOKIE);
};

export interface Access {
  readonly invitation: InvitationRecord;
  readonly user: User;
}

/** The invitation if the signed-in account owns it and it is paid for, else null. */
export const editableInvitation = cache(async (id: string): Promise<Access | null> => {
  if (!/^[a-z0-9]{8,32}$/.test(id)) return null;
  // Asked together: the database can be a long way off.
  const [user, invitation] = await Promise.all([
    currentUser(),
    getPlatform().then(({ db }) => getInvitation(db, id)),
  ]);
  if (!user) return null;
  if (invitation?.ownerId !== user.id || invitation.paidAt === null) return null;
  return { invitation, user };
});

/** The published invitation's link name, when the signed-in account may edit it; else null. */
export const publishedSlug = async (id: string): Promise<string | null> => {
  const invitation = (await editableInvitation(id))?.invitation;
  return invitation?.publishedAt ? invitation.slug : null;
};

/** Sent by one of our own pages (cookies are SameSite=Lax too; this also covers form posts). */
export const isSameOrigin = (request: Request): boolean => {
  const origin = request.headers.get('origin');
  const host =
    request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ?? request.headers.get('host');
  return origin !== null && URL.canParse(origin) && new URL(origin).host === host;
};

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

/**
 * The site's public origin, for links that leave the browser (OAuth redirect URI, payment
 * notification and return URLs): EVERLUNE_PUBLIC_URL when set, else the request's own origin
 * (through a proxy, its forwarded host and protocol).
 */
export const publicOrigin = async (): Promise<string> => {
  const configured = process.env['EVERLUNE_PUBLIC_URL']?.trim();
  if (configured) return new URL(configured).origin;
  const list = await headers();
  const host = list.get('x-forwarded-host')?.split(',')[0]?.trim() ?? list.get('host');
  if (!host) throw new Error('Cannot tell the public origin: set EVERLUNE_PUBLIC_URL');
  const proto = list.get('x-forwarded-proto')?.split(',')[0]?.trim() ?? 'http';
  return new URL(`${proto === 'https' ? 'https' : 'http'}://${host}`).origin;
};

/** Where to go after signing in: only known in-app paths (no open redirects). */
export const safeNext = (value: string | null | undefined): string => {
  if (!value) return '/checkout';
  return /^\/(?:checkout|account|account\/payments|account\/(?:guests|invite)\/[a-z0-9]{8,32}|create|create\/[a-z0-9]{8,32})$/.test(
    value,
  )
    ? value
    : '/checkout';
};
