import 'server-only';
import { BROKEN_INVITATION, SAMPLES } from '@everlune/fixtures';
import { cookies, headers } from 'next/headers';
import { cache } from 'react';
import { SESSION_TTL_MS, type User, userForSession } from './auth';
import { getInvitation, type InvitationRecord } from './invitations';
import { getPlatform } from './platform';

/**
 * Who is asking, and what they may edit: a signed-in account (session cookie) may edit the
 * invitations it owns once they are paid for.
 */

export const SESSION_COOKIE = 'everlune_session';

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

export const setSessionCookie = async (token: string): Promise<void> => {
  (await cookies()).set(SESSION_COOKIE, token, await cookieOptions(SESSION_TTL_MS / 1000));
};

export const sessionToken = async (): Promise<string | undefined> =>
  (await cookies()).get(SESSION_COOKIE)?.value;

export const clearSessionCookie = async (): Promise<void> => {
  (await cookies()).delete(SESSION_COOKIE);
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
  return /^\/(?:checkout|account|account\/guests\/[a-z0-9]{8,32}|create|create\/[a-z0-9]{8,32})$/.test(
    value,
  )
    ? value
    : '/checkout';
};
