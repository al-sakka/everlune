import { createHmac } from 'node:crypto';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { emptyDraft } from '../editor/draft';
import { GUEST_OFFER } from '../pricing';
import {
  allow,
  createSession,
  deleteSession,
  type ProviderProfile,
  signInWithProvider,
  renewSession,
  userForSession,
} from './auth';
import { pkceChallenge, randomId, safeEqual } from './crypto';
import { authorizationUrl, profileFromIdToken } from './google';
import { imageInfo } from './image-info';
import {
  checkSlug,
  createInvitation,
  findPublished,
  getInvitation,
  listInvitations,
  publishInvitation,
  suggestSlug,
  withdrawPromotion,
} from './invitations';
import {
  applyTransaction,
  approveTransfer,
  attachIntention,
  completeFreeOrder,
  discountedAmount,
  openCheckout,
  ORDER_AMOUNT,
  ORDER_CURRENCY,
} from './payments';
import { arrivalFrom, normalizeCode, readSource } from '../attribution';
import { recordStep } from './funnel';
import {
  claimOf,
  claimTransfer,
  declineTransfer,
  getTransfer,
  instapayConfig,
  listTransfers,
  mayApprove,
  orderBeingChecked,
  senderName,
  withdrawTransfer,
} from './instapay';
import { transferApproved, transferToCheck } from './instapay-emails';
import { findReferral } from './referrals';
import { receiveReply, REPLIES_PER_HOUR, type ReplySettings } from './rsvp-endpoint';
import { deleteReply, listReplies, saveReply, totalsByInvitation, totalsOf } from './rsvps';
import { guestsCsv } from '../guests-csv';
import { byteRange } from './byte-range';
import {
  billingName,
  HMAC_FIELDS,
  type PaymobConfig,
  type Transaction,
  verifyRedirect,
  verifyTransaction,
} from './paymob';
import { type KvNamespace, KvBucket } from './platform/kv';
import { createLocalPlatform } from './platform/local';
import type { SqlDatabase } from './platform/types';

const platform = () =>
  createLocalPlatform({
    dataDir: join(tmpdir(), `everlune-test-${randomId(8)}`),
    migrationsDir: join(import.meta.dirname, '../../migrations'),
    inMemory: true,
  });

const fixtureIds = new Set(['en-showcase']);

const google = (overrides: Partial<ProviderProfile> = {}): ProviderProfile => ({
  provider: 'google',
  subject: 'google-sub-1',
  email: 'Layla@Example.com',
  name: 'Layla Haddad',
  ...overrides,
});

describe('accounts and sessions', () => {
  it('creates an account on first sign-in and finds it again by provider id', async () => {
    const { db } = platform();
    const first = await signInWithProvider(db, google(), 0);
    expect(first).toMatchObject({ email: 'layla@example.com', name: 'Layla Haddad' });
    // Same Google account, new email and name: same user, details follow Google.
    const again = await signInWithProvider(
      db,
      google({ email: 'layla.h@example.com', name: 'Layla H.' }),
      1,
    );
    expect(again).toEqual({ id: first.id, email: 'layla.h@example.com', name: 'Layla H.' });
  });

  it('links a provider to the existing account with the same verified email', async () => {
    const { db } = platform();
    await db
      .prepare('INSERT INTO users (id, email, created_at) VALUES (?, ?, ?)')
      .bind('olduser', 'omar@example.com', 0)
      .run();
    const user = await signInWithProvider(
      db,
      google({ subject: 'g-omar', email: 'omar@example.com', name: 'Omar' }),
      1,
    );
    expect(user.id).toBe('olduser');
    const other = await signInWithProvider(
      db,
      google({ subject: 'g-other', email: 'other@example.com' }),
      2,
    );
    expect(other.id).not.toBe('olduser');
  });

  it('never moves an email onto a second account', async () => {
    const { db } = platform();
    const a = await signInWithProvider(db, google({ subject: 'a', email: 'a@example.com' }), 0);
    await signInWithProvider(db, google({ subject: 'b', email: 'b@example.com' }), 0);
    // Google account "a" now reports b's address: a keeps its own.
    const again = await signInWithProvider(db, google({ subject: 'a', email: 'b@example.com' }), 1);
    expect(again).toMatchObject({ id: a.id, email: 'a@example.com' });
  });

  it('keeps sessions until they expire or are deleted', async () => {
    const { db } = platform();
    const user = await signInWithProvider(db, google(), 0);
    const token = await createSession(db, user.id, 0);
    expect(await userForSession(db, token, 1)).toEqual(user);
    expect(await userForSession(db, `${token}x`, 1)).toBeNull();
    expect(await userForSession(db, token, 31 * 24 * 60 * 60 * 1000)).toBeNull();
    await deleteSession(db, token);
    expect(await userForSession(db, token, 2)).toBeNull();
  });

  it('keeps a session for 30 days after the last visit', async () => {
    const { db } = platform();
    const day = 24 * 60 * 60 * 1000;
    const user = await signInWithProvider(db, google(), 0);
    const token = await createSession(db, user.id, 0);
    expect(await renewSession(db, token, day / 2)).toBe(false); // renewed at most once a day
    expect(await renewSession(db, token, 20 * day)).toBe(true);
    expect(await userForSession(db, token, 49 * day)).toEqual(user);
    // Ended is ended.
    expect(await renewSession(db, token, 51 * day)).toBe(false);
    expect(await userForSession(db, token, 51 * day)).toBeNull();
  });

  it('rate-limits in fixed windows', async () => {
    const { db } = platform();
    const results = [];
    for (let i = 0; i < 4; i += 1) results.push(await allow(db, 'k', 3, 1000, i));
    expect(results).toEqual([true, true, true, false]);
    expect(await allow(db, 'k', 3, 1000, 2000)).toBe(true);
  });
});

const idToken = (claims: Record<string, unknown>) =>
  [
    Buffer.from(JSON.stringify({ alg: 'RS256' })).toString('base64url'),
    Buffer.from(JSON.stringify(claims)).toString('base64url'),
    'signature',
  ].join('.');

describe('Google sign-in', () => {
  const now = 1_800_000_000_000;
  const valid = {
    iss: 'https://accounts.google.com',
    aud: 'client-id',
    exp: now / 1000 + 600,
    nonce: 'n0nce',
    sub: '1234567890',
    email: 'layla@gmail.com',
    email_verified: true,
    name: 'Layla Haddad',
  };
  const check = (claims: Record<string, unknown>) =>
    profileFromIdToken(idToken(claims), { clientId: 'client-id', nonce: 'n0nce', now });

  it('accepts a valid ID token', () => {
    expect(check(valid)).toEqual({
      provider: 'google',
      subject: '1234567890',
      email: 'layla@gmail.com',
      name: 'Layla Haddad',
    });
  });

  it('refuses tokens for another app, another attempt, expired or unverified', () => {
    expect(check({ ...valid, aud: 'someone-else' })).toBe('wrong-audience');
    expect(check({ ...valid, iss: 'https://evil.example' })).toBe('invalid-token');
    expect(check({ ...valid, nonce: 'replayed' })).toBe('invalid-token');
    expect(check({ ...valid, exp: now / 1000 - 1 })).toBe('expired');
    expect(check({ ...valid, email_verified: false })).toBe('unverified-email');
    expect(check({ ...valid, sub: '' })).toBe('invalid-token');
    expect(profileFromIdToken('not-a-token', { clientId: 'client-id', nonce: 'n', now })).toBe(
      'invalid-token',
    );
  });

  it('sends Google a PKCE challenge, state and nonce', async () => {
    const url = new URL(
      await authorizationUrl(
        {
          clientId: 'client-id',
          clientSecret: 's',
          authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
          tokenUrl: 'https://oauth2.googleapis.com/token',
        },
        {
          redirectUri: 'https://everlune.test/auth/google/callback',
          state: 'st',
          nonce: 'no',
          verifier: 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
        },
      ),
    );
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: 'client-id',
      redirect_uri: 'https://everlune.test/auth/google/callback',
      response_type: 'code',
      scope: 'openid email profile',
      state: 'st',
      nonce: 'no',
      // RFC 7636 appendix B test vector.
      code_challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
      code_challenge_method: 'S256',
      prompt: 'select_account',
    });
  });
});

describe('invitations', () => {
  it('lists only paid invitations and publishes at a unique link', async () => {
    const { db } = platform();
    const user = await signInWithProvider(db, google(), 0);
    const id = await createInvitation(db, { draft: emptyDraft(), ownerId: user.id, now: 0 });
    expect(await getInvitation(db, id)).toMatchObject({ ownerId: user.id, paidAt: null });
    expect(await listInvitations(db, user.id)).toEqual([]);
    await db.prepare('UPDATE invitations SET paid_at = 1 WHERE id = ?').bind(id).run();
    expect((await listInvitations(db, user.id)).map((item) => item.id)).toEqual([id]);

    expect(await checkSlug(db, 'layla-and-omar', { fixtureIds })).toBeNull();
    await publishInvitation(db, { id, slug: 'layla-and-omar', document: { hello: 1 }, now: 5 });
    expect(await findPublished(db, 'layla-and-omar')).toEqual({ hello: 1 });
    expect(await checkSlug(db, 'layla-and-omar', { fixtureIds })).toBe('taken');
    expect(await checkSlug(db, 'layla-and-omar', { fixtureIds, exceptId: id })).toBeNull();
    expect(await suggestSlug(db, ['Layla', 'Omar'], { fixtureIds })).toBe('layla-and-omar-2');
  });

  it('knows what is published, for the editing limits', async () => {
    const { db } = platform();
    const user = await signInWithProvider(db, google(), 0);
    const draft = { ...emptyDraft(), promotion: true };
    const id = await createInvitation(db, { draft, ownerId: user.id, now: 0 });
    expect(await getInvitation(db, id)).toMatchObject({ unlimitedEdits: false, published: null });
    const document = {
      couple: { partner1: { fullName: 'Layla Haddad' }, partner2: { fullName: 'Omar Khalil' } },
      event: { date: '2027-06-12', timeZone: 'Asia/Dubai' },
    };
    await publishInvitation(db, { id, slug: 'layla-and-omar', document, now: 5 });
    await db.prepare('UPDATE invitations SET unlimited_edits = 1 WHERE id = ?').bind(id).run();
    expect(await getInvitation(db, id)).toMatchObject({
      publishedAt: 5,
      unlimitedEdits: true,
      published: {
        bride: 'Layla Haddad',
        groom: 'Omar Khalil',
        date: '2027-06-12',
        timeZone: 'Asia/Dubai',
      },
    });
    await withdrawPromotion(db, id, 6);
    expect((await getInvitation(db, id))?.draft).toMatchObject({ promotion: false });
    expect(await findPublished(db, 'layla-and-omar')).toEqual(document);
  });

  it('refuses malformed, reserved and sample links', async () => {
    const { db } = platform();
    expect(await checkSlug(db, 'Layla & Omar', { fixtureIds })).toBe('format');
    expect(await checkSlug(db, 'ab', { fixtureIds })).toBe('format');
    expect(await checkSlug(db, 'create', { fixtureIds })).toBe('reserved');
    expect(await checkSlug(db, 'checkout', { fixtureIds })).toBe('reserved');
    expect(await checkSlug(db, 'en-showcase', { fixtureIds })).toBe('reserved');
    expect(await suggestSlug(db, ['Zoë', 'José'], { fixtureIds })).toBe('zoe-and-jose');
    expect(await suggestSlug(db, ['ليلى', ''], { fixtureIds })).toBe('our-wedding');
  });
});

describe('guest replies', () => {
  /** A signed-in couple with a published invitation. */
  const couple = async () => {
    const { db } = platform();
    const user = await signInWithProvider(db, google(), 0);
    const id = await createInvitation(db, { draft: emptyDraft(), ownerId: user.id, now: 0 });
    await publishInvitation(db, { id, slug: 'layla-and-omar', document: {}, now: 0 });
    return { db, user, id };
  };
  const yes = { attending: true, name: 'Sara Ahmed', guests: 3, phone: '', note: '' };
  const no = { attending: false, name: 'Omar Said', guests: 0, phone: '', note: '' };
  const settings = (id: string, overrides: Partial<ReplySettings> = {}): ReplySettings => ({
    invitationId: id,
    maxGuests: 4,
    closesAt: 1_000_000,
    ...overrides,
  });

  it('saves a reply, and a second send with its token updates it instead of adding one', async () => {
    const { db, id } = await couple();
    const first = await receiveReply({
      db,
      settings: settings(id),
      body: yes,
      address: '1.1.1.1',
      now: 10,
    });
    expect(first.status).toBe(200);
    if (!first.body.ok) throw new Error('refused');
    const { token } = first.body;
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const again = await receiveReply({
      db,
      settings: settings(id),
      body: { ...yes, guests: 2, note: 'See you there!', token },
      address: '1.1.1.1',
      now: 20,
    });
    expect(again.body).toEqual({ ok: true, token });
    expect(await listReplies(db, id)).toEqual([
      expect.objectContaining({
        name: 'Sara Ahmed',
        attending: true,
        guests: 2,
        note: 'See you there!',
        updatedAt: 20,
        createdAt: 10,
      }),
    ]);

    // Changing their mind: a decline counts nobody.
    await receiveReply({
      db,
      settings: settings(id),
      body: { ...no, name: 'Sara Ahmed', token },
      address: '1.1.1.1',
      now: 30,
    });
    expect(await listReplies(db, id)).toEqual([
      expect.objectContaining({ attending: false, guests: 0 }),
    ]);
  });

  it('adds a new row for an unknown token rather than touching another guest’s reply', async () => {
    const { db, id } = await couple();
    await saveReply(db, { invitationId: id, reply: yes, now: 1 });
    const outcome = await receiveReply({
      db,
      settings: settings(id),
      body: { ...no, token: 'x'.repeat(43) },
      address: 'a',
      now: 2,
    });
    expect(outcome.body.ok && outcome.body.token).not.toBe('x'.repeat(43));
    expect((await listReplies(db, id)).map((reply) => reply.name)).toEqual([
      'Omar Said',
      'Sara Ahmed',
    ]);
  });

  it('keeps to the couple’s limit, the celebration’s end and published invitations only', async () => {
    const { db, id } = await couple();
    const send = (body: unknown, overrides: Partial<ReplySettings> | null = {}, now = 10) =>
      receiveReply({
        db,
        settings: overrides === null ? undefined : settings(id, overrides),
        body,
        address: 'a',
        now,
      });
    expect(await send({ ...yes, guests: 5 })).toEqual({
      status: 400,
      body: { ok: false, error: 'invalid' },
    });
    expect((await send({ ...yes, guests: 5 }, { maxGuests: 5 })).status).toBe(200);
    expect(await send(yes, {}, 1_000_001)).toEqual({
      status: 409,
      body: { ok: false, error: 'closed' },
    });
    expect(await send(yes, null)).toEqual({
      status: 404,
      body: { ok: false, error: 'unavailable' },
    });
    expect((await send({ name: 'Sara' })).status).toBe(400);
    expect((await send('not json')).status).toBe(400);
  });

  it('thanks bots that fill the hidden field and saves nothing', async () => {
    const { db, id } = await couple();
    const outcome = await receiveReply({
      db,
      settings: settings(id),
      body: { ...yes, website: 'https://spam.example' },
      address: 'a',
      now: 1,
    });
    expect(outcome.body.ok).toBe(true);
    expect(await listReplies(db, id)).toEqual([]);
  });

  it('limits replies from one address', async () => {
    const { db, id } = await couple();
    for (let i = 0; i < REPLIES_PER_HOUR; i += 1) {
      const outcome = await receiveReply({
        db,
        settings: settings(id),
        body: yes,
        address: 'b',
        now: 5,
      });
      expect(outcome.status).toBe(200);
    }
    expect(
      await receiveReply({ db, settings: settings(id), body: yes, address: 'b', now: 6 }),
    ).toEqual({
      status: 429,
      body: { ok: false, error: 'busy' },
    });
    expect(
      (await receiveReply({ db, settings: settings(id), body: yes, address: 'c', now: 6 })).status,
    ).toBe(200);
  });

  it('adds up who is coming, per invitation, and lets the couple remove a reply', async () => {
    const { db, user, id } = await couple();
    await saveReply(db, { invitationId: id, reply: yes, now: 1 });
    await saveReply(db, { invitationId: id, reply: { ...yes, name: 'Huda', guests: 1 }, now: 2 });
    await saveReply(db, { invitationId: id, reply: no, now: 3 });
    const replies = await listReplies(db, id);
    expect(replies.map((reply) => reply.name)).toEqual(['Omar Said', 'Huda', 'Sara Ahmed']);
    expect(totalsOf(replies)).toEqual({ coming: 4, accepted: 2, declined: 1, replies: 3 });
    expect((await totalsByInvitation(db, user.id)).get(id)).toEqual({
      coming: 4,
      accepted: 2,
      declined: 1,
      replies: 3,
    });
    const other = await signInWithProvider(
      db,
      google({ subject: 'someone-else', email: 'x@example.com' }),
      0,
    );
    expect((await totalsByInvitation(db, other.id)).size).toBe(0);

    const huda = replies.find((reply) => reply.name === 'Huda');
    if (!huda) throw new Error('missing');
    expect(await deleteReply(db, 'another-invitation', huda.id)).toBe(false);
    expect(await deleteReply(db, id, huda.id)).toBe(true);
    expect(totalsOf(await listReplies(db, id))).toMatchObject({ coming: 3, replies: 2 });
  });

  it('exports a spreadsheet that opens Arabic names and never runs formulas', async () => {
    const { db, id } = await couple();
    await saveReply(db, {
      invitationId: id,
      reply: { ...yes, name: 'ليلى', note: 'Hello, "friends"\nSee you' },
      now: Date.UTC(2027, 0, 2, 10),
    });
    await saveReply(db, {
      invitationId: id,
      reply: { ...no, name: '=HYPERLINK("x")' },
      now: Date.UTC(2027, 0, 3, 10),
    });
    const csv = guestsCsv(await listReplies(db, id), 'Asia/Dubai', 'en');
    expect(csv.startsWith('\uFEFFName,Reply,People,Phone,Note,Replied\r\n')).toBe(true);
    const lines = csv.slice(1).trim().split('\r\n');
    expect(lines[1]).toBe('ليلى,Coming,3,,"Hello, ""friends""\nSee you","2 Jan 2027, 14:00"');
    expect(lines[2]).toBe(`"'=HYPERLINK(""x"")",Not coming,0,,,"3 Jan 2027, 14:00"`);
  });
});

const CARD = 4001;
const integrations = new Set([CARD]);

/** A checkout with its intention, as the server leaves it before the payment. */
const checkout = async (db: SqlDatabase, userId: string, now = 0, providerOrderId = '9001') => {
  const opened = await openCheckout(db, { userId, timeZone: 'Africa/Cairo', now });
  return attachIntention(
    db,
    opened.order.id,
    {
      id: `pi_${providerOrderId}`,
      clientSecret: `csk_${providerOrderId}`,
      orderId: providerOrderId,
    },
    now,
  );
};

const paid = (providerOrderId: string, overrides: Partial<Transaction> = {}): Transaction => ({
  id: `tx-${providerOrderId}`,
  providerOrderId,
  merchantReference: null,
  amount: ORDER_AMOUNT,
  currency: ORDER_CURRENCY,
  integrationId: CARD,
  success: true,
  pending: false,
  refunded: false,
  voided: false,
  ...overrides,
});

describe('payments', () => {
  it('charges the listed price for a new, locked invitation', async () => {
    const { db } = platform();
    const user = await signInWithProvider(db, google(), 0);
    const order = await checkout(db, user.id);
    expect(ORDER_AMOUNT).toBe(19900);
    expect(order).toMatchObject({ amount: 19900, currency: 'EGP', status: 'pending' });
    const invitation = await getInvitation(db, order.invitationId);
    expect(invitation).toMatchObject({ ownerId: user.id, paidAt: null });
  });

  it('resumes the open payment instead of starting a second one', async () => {
    const { db } = platform();
    const user = await signInWithProvider(db, google(), 0);
    const order = await checkout(db, user.id);
    const again = await openCheckout(db, { userId: user.id, now: 60_000 });
    expect(again).toMatchObject({ kind: 'reuse', order: { id: order.id } });
    // After the payment session runs out, a new order is opened for the same invitation.
    const later = await openCheckout(db, { userId: user.id, now: 50 * 60_000 });
    expect(later.kind).toBe('new');
    expect(later.order.id).not.toBe(order.id);
    expect(later.order.invitationId).toBe(order.invitationId);
  });

  it('follows the language of the checkout until the invitation is paid for', async () => {
    const { db } = platform();
    const user = await signInWithProvider(db, google(), 0);
    const { order } = await openCheckout(db, { userId: user.id, language: 'en', now: 0 });
    const draft = async () => (await getInvitation(db, order.invitationId))?.draft;
    expect(await draft()).toMatchObject({ language: 'en' });
    // Turned to Arabic, and the same payment goes on.
    const again = { userId: user.id, language: 'ar', cards: false, now: 1000 } as const;
    expect(await openCheckout(db, again)).toMatchObject({
      kind: 'reuse',
    });
    expect(await draft()).toMatchObject({ language: 'ar' });
  });

  it('unlocks the invitation once, however often Paymob repeats itself', async () => {
    const { db } = platform();
    const user = await signInWithProvider(db, google(), 0);
    const order = await checkout(db, user.id);
    const first = await applyTransaction(db, paid('9001'), { integrations, now: 10 });
    expect(first).toMatchObject({ outcome: 'paid', order: { status: 'paid' } });
    expect((await getInvitation(db, order.invitationId))?.paidAt).toBe(10);
    const repeat = await applyTransaction(db, paid('9001'), { integrations, now: 20 });
    expect(repeat).toMatchObject({ outcome: 'paid', order: { invitationId: order.invitationId } });
    expect((await getInvitation(db, order.invitationId))?.paidAt).toBe(10);
  });

  it('ignores declined, pending, unknown and mismatched payments', async () => {
    const { db } = platform();
    const user = await signInWithProvider(db, google(), 0);
    const order = await checkout(db, user.id);
    const opts = { integrations, now: 10 };
    expect((await applyTransaction(db, paid('9001', { success: false }), opts)).outcome).toBe(
      'not-paid',
    );
    expect((await applyTransaction(db, paid('9001', { pending: true }), opts)).outcome).toBe(
      'not-paid',
    );
    expect((await applyTransaction(db, paid('404'), opts)).outcome).toBe('unknown-order');
    expect((await applyTransaction(db, paid('9001', { amount: 100 }), opts)).outcome).toBe(
      'mismatch',
    );
    expect((await applyTransaction(db, paid('9001', { currency: 'USD' }), opts)).outcome).toBe(
      'mismatch',
    );
    expect((await applyTransaction(db, paid('9001', { integrationId: 1 }), opts)).outcome).toBe(
      'mismatch',
    );
    // Our order id as the merchant reference only counts with the matching Paymob order.
    expect(
      (await applyTransaction(db, paid('777', { merchantReference: order.id }), opts)).outcome,
    ).toBe('unknown-order');
    expect((await getInvitation(db, order.invitationId))?.paidAt).toBeNull();
  });

  it('records refunds', async () => {
    const { db } = platform();
    const user = await signInWithProvider(db, google(), 0);
    await checkout(db, user.id);
    await applyTransaction(db, paid('9001'), { integrations, now: 10 });
    const refund = await applyTransaction(db, paid('9001', { refunded: true }), {
      integrations,
      now: 20,
    });
    expect(refund).toMatchObject({ outcome: 'refunded', order: { status: 'refunded' } });
  });

  it('gives a second payment for the same invitation an invitation of its own', async () => {
    const { db } = platform();
    const user = await signInWithProvider(db, google(), 0);
    const first = await checkout(db, user.id, 0, '1');
    const second = await checkout(db, user.id, 50 * 60_000, '2');
    expect(second.invitationId).toBe(first.invitationId);
    await applyTransaction(db, paid('2'), { integrations, now: 51 * 60_000 });
    const late = await applyTransaction(db, paid('1'), { integrations, now: 52 * 60_000 });
    if (late.outcome !== 'paid') throw new Error(late.outcome);
    expect(late.order.invitationId).not.toBe(first.invitationId);
    expect((await getInvitation(db, late.order.invitationId))?.paidAt).not.toBeNull();
    expect(await listInvitations(db, user.id)).toHaveLength(2);
  });
});

describe('referral codes', () => {
  const addCode = async (
    db: SqlDatabase,
    code: string,
    percent: number,
    uses: number | null = null,
  ) => {
    await db
      .prepare(
        'INSERT INTO referral_codes (code, discount_percent, name, uses_left, created_at) VALUES (?, ?, ?, ?, 0)',
      )
      .bind(code, percent, 'Nour Events', uses)
      .run();
  };

  it('finds codes in any case and refuses malformed ones', async () => {
    const { db } = platform();
    await addCode(db, 'NOUR10', 10);
    expect(await findReferral(db, ' nour10 ')).toMatchObject({
      code: 'NOUR10',
      discountPercent: 10,
    });
    expect(await findReferral(db, 'NOPE')).toBeNull();
    expect(normalizeCode('a')).toBeNull();
    expect(normalizeCode("x' OR 1=1")).toBeNull();
    // The database itself refuses lowercase codes and impossible discounts.
    await expect(addCode(db, 'lower', 10)).rejects.toThrow();
    await expect(addCode(db, 'TOOMUCH', 101)).rejects.toThrow();
  });

  it('charges the discounted price, and only accepts that amount', async () => {
    const { db } = platform();
    const user = await signInWithProvider(db, google(), 0);
    expect(discountedAmount(10)).toBe(17910);
    expect(discountedAmount(33)).toBe(13333);
    const opened = await openCheckout(db, {
      userId: user.id,
      referral: { code: 'NOUR10', percent: 10 },
      now: 0,
    });
    expect(opened.order).toMatchObject({
      amount: 17910,
      referralCode: 'NOUR10',
      discountPercent: 10,
    });
    await attachIntention(db, opened.order.id, { id: 'pi', clientSecret: 'cs', orderId: '77' }, 0);
    expect(
      (await applyTransaction(db, paid('77', { amount: ORDER_AMOUNT }), { integrations, now: 1 }))
        .outcome,
    ).toBe('mismatch');
    expect(
      (await applyTransaction(db, paid('77', { amount: 17910 }), { integrations, now: 1 })).outcome,
    ).toBe('paid');
  });

  it('keeps an applied code across reloads, and switches when the code changes', async () => {
    const { db } = platform();
    const user = await signInWithProvider(db, google(), 0);
    const open = async (referral?: { code: string; percent: number } | null) => {
      const result = await openCheckout(db, { userId: user.id, referral, now: 1000 });
      if (result.kind === 'new') {
        await attachIntention(
          db,
          result.order.id,
          { id: `pi-${result.order.id}`, clientSecret: 'cs', orderId: result.order.id },
          1000,
        );
      }
      return result;
    };
    const full = await open();
    expect(full.order.amount).toBe(ORDER_AMOUNT);
    const discounted = await open({ code: 'NOUR10', percent: 10 });
    expect(discounted).toMatchObject({ kind: 'new', order: { amount: 17910 } });
    // A reload (no choice) resumes the latest payment, discount included.
    expect(await open()).toMatchObject({ kind: 'reuse', order: { id: discounted.order.id } });
    // Removing the code resumes the full-price payment.
    expect(await open(null)).toMatchObject({ kind: 'reuse', order: { id: full.order.id } });
    expect(discounted.order.invitationId).toBe(full.order.invitationId);
  });

  it('unlocks a fully discounted invitation without any payment', async () => {
    const { db } = platform();
    const user = await signInWithProvider(db, google(), 0);
    const opened = await openCheckout(db, {
      userId: user.id,
      referral: { code: 'FREE', percent: 100 },
      now: 0,
    });
    expect(opened.order.amount).toBe(0);
    const done = await completeFreeOrder(db, opened.order, 5);
    expect(done).toMatchObject({ status: 'paid' });
    expect((await getInvitation(db, opened.order.invitationId))?.paidAt).toBe(5);
    // Only free orders can skip the payment.
    const normal = await openCheckout(db, { userId: user.id, referral: null, now: 10 });
    await expect(completeFreeOrder(db, normal.order, 11)).rejects.toThrow();
  });

  const usesLeft = async (db: SqlDatabase, code: string) =>
    (await findReferral(db, code))?.usesLeft;
  const customer = (db: SqlDatabase, n: number) =>
    signInWithProvider(
      db,
      google({ subject: `sub-${String(n)}`, email: `c${String(n)}@x.com` }),
      0,
    );

  it('takes one use per paid order, never for a typed code or a repeated notification', async () => {
    const { db } = platform();
    await addCode(db, 'TWICE', 10, 2);
    await addCode(db, 'ALWAYS', 10);
    const pay = async (n: number, code: string) => {
      const user = await customer(db, n);
      const { order } = await openCheckout(db, {
        userId: user.id,
        referral: { code, percent: 10 },
        now: 0,
      });
      const provider = String(n);
      await attachIntention(db, order.id, { id: 'pi', clientSecret: 'cs', orderId: provider }, 0);
      return () =>
        applyTransaction(db, paid(provider, { amount: 17910 }), { integrations, now: 1 });
    };
    const first = await pay(1, 'TWICE');
    const second = await pay(2, 'TWICE');
    const third = await pay(3, 'TWICE');
    expect(await usesLeft(db, 'TWICE')).toBe(2);
    await first();
    await first();
    expect(await usesLeft(db, 'TWICE')).toBe(1);
    await second();
    expect(await usesLeft(db, 'TWICE')).toBe(0);

    // A payment opened before that keeps its price through a reload.
    const { id } = await customer(db, 3);
    expect(await openCheckout(db, { userId: id, now: 2 })).toMatchObject({
      kind: 'reuse',
      order: { amount: 17910, referralCode: 'TWICE' },
    });
    expect((await third()).outcome).toBe('paid');
    expect(await usesLeft(db, 'TWICE')).toBe(0);

    await (
      await pay(4, 'ALWAYS')
    )();
    expect(await usesLeft(db, 'ALWAYS')).toBeNull();
    await expect(addCode(db, 'MINUS', 10, -1)).rejects.toThrow();
  });

  it('gives a free code with one use to one customer only, even at the same moment', async () => {
    const { db } = platform();
    await addCode(db, 'FREE1', 100, 1);
    const open = async (n: number) =>
      (
        await openCheckout(db, {
          userId: (await customer(db, n)).id,
          referral: { code: 'FREE1', percent: 100 },
          now: 0,
        })
      ).order;
    const orders = [await open(1), await open(2)] as const;
    const done = await Promise.all(orders.map((order) => completeFreeOrder(db, order, 5)));
    expect(done.filter(Boolean)).toHaveLength(1);
    expect(await usesLeft(db, 'FREE1')).toBe(0);
    const loser = orders[done.indexOf(null)];
    expect((await getInvitation(db, loser?.invitationId ?? ''))?.paidAt).toBeNull();
    // Completing the winner's again changes nothing.
    const winner = orders[done[0] ? 0 : 1];
    expect(await completeFreeOrder(db, winner, 6)).toMatchObject({ status: 'paid' });
    expect(await usesLeft(db, 'FREE1')).toBe(0);
  });
});

describe('InstaPay transfers', () => {
  const setUp = async (referral?: { code: string; percent: number }) => {
    const { db } = platform();
    const user = await signInWithProvider(db, google(), 0);
    const { order } = await openCheckout(db, { userId: user.id, referral, cards: false, now: 0 });
    const claim = (now = 1, sender = 'Layla Haddad', userId = user.id) =>
      claimTransfer(db, { orderId: order.id, userId, sender, now });
    const paidAt = async () => (await getInvitation(db, order.invitationId))?.paidAt;
    return { db, user, order, claim, paidAt };
  };

  it('is offered only with a link and someone to approve', () => {
    const link = 'https://ipn.eg/S/x';
    const env = { NODE_ENV: 'test', INSTAPAY_LINK: link } as const;
    expect(instapayConfig(env)).toBeNull();
    const approved = { ...env, INSTAPAY_APPROVER_EMAIL: 'Owner@X.co' };
    const config = instapayConfig(approved);
    expect(config).toEqual({ approver: 'owner@x.co', link, qr: link });
    const signed = 'https://ipn.eg/C/Q/x?ISIGN=abc';
    expect(instapayConfig({ ...approved, INSTAPAY_QR: signed })).toMatchObject({
      link,
      qr: signed,
    });
    expect(instapayConfig({ ...approved, INSTAPAY_LINK: '' })).toBeNull();
    expect(instapayConfig({ ...approved, INSTAPAY_LINK: 'javascript:alert(1)' })).toBeNull();
    expect(mayApprove({ email: 'owner@x.co' }, config)).toBe(true);
    expect(mayApprove({ email: 'layla@x.co' }, config)).toBe(false);
    expect(mayApprove({ email: '' }, null)).toBe(false);
  });

  it('unlocks the invitation only when the owner approves, and only once', async () => {
    const { db, user, order, claim, paidAt } = await setUp();
    // Nothing to approve before the customer says they paid.
    expect(await approveTransfer(db, order.id, 1)).toBeNull();
    expect(await claim()).toBe(true);
    expect(await orderBeingChecked(db, user.id)).toBe(order.id);
    expect(await paidAt()).toBeNull();
    const both = await Promise.all([
      approveTransfer(db, order.id, 5),
      approveTransfer(db, order.id, 5),
    ]);
    expect(both.filter(Boolean)).toHaveLength(1);
    expect(both.find(Boolean)).toMatchObject({
      status: 'paid',
      invitationId: order.invitationId,
    });
    expect(await paidAt()).toBe(5);
    expect(await claimOf(db, order.id, user.id)).toBe('approved');
    expect(await orderBeingChecked(db, user.id)).toBeNull();
    // Too late to change anything.
    expect(await claim(6)).toBe(false);
    expect(await declineTransfer(db, order.id, 6)).toBe(false);
    expect(await listInvitations(db, user.id)).toHaveLength(1);
  });

  it('takes one use of a limited code, when approved', async () => {
    const { db, order, claim } = await setUp({ code: 'ONCE', percent: 10 });
    await db
      .prepare(
        "INSERT INTO referral_codes (code, discount_percent, name, uses_left, created_at) VALUES ('ONCE', 10, 'x', 2, 0)",
      )
      .run();
    await claim();
    expect((await getTransfer(db, order.id))?.amount).toBe(17910);
    expect((await findReferral(db, 'ONCE'))?.usesLeft).toBe(2);
    await approveTransfer(db, order.id, 2);
    await approveTransfer(db, order.id, 3);
    expect((await findReferral(db, 'ONCE'))?.usesLeft).toBe(1);
  });

  it('can be said again after "not received", and approved if it arrives late', async () => {
    const { db, user, order, claim, paidAt } = await setUp();
    await claim();
    expect(await declineTransfer(db, order.id, 2)).toBe(true);
    expect(await claimOf(db, order.id, user.id)).toBe('declined');
    expect(await claim(3, 'Omar Haddad')).toBe(true);
    await withdrawTransfer(db, { orderId: order.id, userId: 'someone-else', now: 4 });
    expect(await claimOf(db, order.id, user.id)).toBe('waiting');
    await withdrawTransfer(db, { orderId: order.id, userId: user.id, now: 4 });
    const { waiting, done } = await listTransfers(db);
    expect(waiting).toEqual([]);
    expect(done).toMatchObject([{ sender: 'Omar Haddad', status: 'withdrawn' }]);
    expect(await approveTransfer(db, order.id, 5)).not.toBeNull();
    expect(await paidAt()).toBe(5);
  });

  it('is only for the customer’s own order', async () => {
    const { db, order, claim } = await setUp();
    expect(await claim(1, 'Thief', 'someone-else')).toBe(false);
    expect(await getTransfer(db, order.id)).toBeNull();
    await claim();
    expect(await claimOf(db, order.id, 'someone-else')).toBeNull();
  });

  it('never approves an order already paid by card, and says so', async () => {
    const { db, user } = await setUp();
    const order = await checkout(db, user.id, 10);
    await claimTransfer(db, { orderId: order.id, userId: user.id, sender: 'Layla', now: 11 });
    await applyTransaction(db, paid('9001'), { integrations, now: 12 });
    expect(await approveTransfer(db, order.id, 13)).toBeNull();
    expect((await listTransfers(db)).waiting).toMatchObject([{ paidOtherwise: true }]);
  });

  it('keeps the price while a transfer may be on its way', async () => {
    const { db, user, order } = await setUp({ code: 'NOUR10', percent: 10 });
    const hour = 60 * 60_000;
    expect(await openCheckout(db, { userId: user.id, cards: false, now: 5 * hour })).toMatchObject({
      kind: 'reuse',
      order: { id: order.id },
    });
    // With cards, the form is new, at the same price for the same invitation.
    expect(await openCheckout(db, { userId: user.id, now: 5 * hour })).toMatchObject({
      kind: 'new',
      order: { amount: 17910, referralCode: 'NOUR10', invitationId: order.invitationId },
    });
    const later = await openCheckout(db, { userId: user.id, cards: false, now: 40 * hour });
    expect(later).toMatchObject({ kind: 'new', order: { amount: ORDER_AMOUNT } });
  });

  it('tells the owner the discounted amount and the referral code', async () => {
    const { db, order, claim } = await setUp({ code: 'NOUR10', percent: 10 });
    await claim(1, 'Layla Haddad');
    const transfer = await getTransfer(db, order.id);
    if (!transfer) throw new Error('No transfer');
    const { text } = transferToCheck(transfer, 'https://e.me');
    expect(text).toContain('Amount: 179.10 EGP');
    expect(text).toContain('Name: Layla Haddad');
    expect(text).toContain('Referral code: NOUR10 (10% off)');
  });

  it('reads names of any script, and writes them safely in emails', async () => {
    expect(senderName('  ليلى   حداد ')).toBe('ليلى حداد');
    expect(senderName('Layla\nBcc: x')).toBe('Layla Bcc: x');
    expect(senderName('1234')).toBeUndefined();
    expect(senderName('x'.repeat(81))).toBeUndefined();
    expect(senderName({})).toBeUndefined();
    const { db, order, claim } = await setUp();
    await claim(1, '<b>Layla</b>');
    const transfer = await getTransfer(db, order.id);
    if (!transfer) throw new Error('No transfer');
    const email = transferToCheck(transfer, 'https://e.me');
    expect(email).toMatchObject({
      to: 'info@everlune.me',
      subject: 'InstaPay: check 199 EGP from <b>Layla</b>',
    });
    expect(email.html).toContain('&lt;b&gt;Layla');
    expect(email.html).not.toContain('<b>');
    expect(email.text).toContain('Amount: 199 EGP');
    expect(email.text).toContain('Name: <b>Layla</b>');
    expect(email.text).toContain('Referral code: none');
    expect(transferApproved(transfer, 'abc', 'https://e.me')).toMatchObject({
      to: 'layla@example.com',
      text: expect.stringContaining('https://e.me/create/abc') as string,
    });
  });
});

describe('where customers come from', () => {
  const arrive = (search: string, referrer = '') => arrivalFrom(search, referrer, 'everlune.test');

  it('reads campaign links, partner codes and referring sites', () => {
    expect(arrive('?utm_source=TikTok&utm_campaign=Kids Reel')).toEqual({
      source: 'tiktok/kids-reel',
      explicit: true,
    });
    expect(arrive('?ref=nour10')).toEqual({ source: 'nour10', code: 'NOUR10', explicit: true });
    expect(arrive('?ref=GUEST10&mood=floral')).toMatchObject({
      source: 'guest',
      code: 'GUEST10',
    });
    expect(arrive('', 'https://l.instagram.com/?u=x')).toEqual({
      source: 'instagram.com',
      explicit: false,
    });
    // Our own pages, sign-in and nothing at all say nothing.
    expect(arrive('', 'https://everlune.test/create')).toEqual({ explicit: false });
    expect(arrive('', 'https://accounts.google.com/')).toEqual({ explicit: false });
    expect(arrive('?ref=<script>&utm_source=%22%3B--')).toEqual({ explicit: false });
    expect(readSource("x' OR 1")).toBeUndefined();
  });

  it('counts steps per day and source, and forgets old rate limits', async () => {
    const { db } = platform();
    const day = 24 * 60 * 60 * 1000;
    await allow(db, 'old', 5, 1000, 0);
    const visit = { step: 'visit', source: 'tiktok', address: '1.2.3.4' };
    await recordStep(db, { ...visit, now: 5 * day });
    await recordStep(db, { ...visit, now: 5 * day + 1 });
    await recordStep(db, { ...visit, step: 'hack', now: 5 * day });
    await recordStep(db, { ...visit, source: undefined, now: 6 * day });
    const { results } = await db
      .prepare('SELECT day, source, step, count FROM funnel ORDER BY day')
      .all();
    expect(results.map((row) => ({ ...row }))).toEqual([
      { day: '1970-01-06', source: 'tiktok', step: 'visit', count: 2 },
      { day: '1970-01-07', source: 'direct', step: 'visit', count: 1 },
    ]);
    const keys = await db.prepare('SELECT key FROM rate_limits').all<{ key: string }>();
    expect(keys.results.some(({ key }) => key === 'old' || key.includes('1.2.3.4'))).toBe(false);
  });

  it('keeps the source on the order, and offers guests their code', async () => {
    const { db } = platform();
    const user = await signInWithProvider(db, google(), 0);
    const { order } = await openCheckout(db, { userId: user.id, source: 'guest', now: 0 });
    const row = await db.prepare('SELECT source FROM orders WHERE id = ?').bind(order.id).first();
    expect(row?.['source']).toBe('guest');
    expect(await findReferral(db, GUEST_OFFER.code)).toMatchObject({
      discountPercent: GUEST_OFFER.percent,
    });
  });
});

describe('Paymob signatures', () => {
  const config: PaymobConfig = {
    apiBase: 'https://accept.paymob.com',
    secretKey: 'sk',
    publicKey: 'pk',
    hmacSecret: 'hmac-secret',
    apiKey: null,
    integrations: new Map([['card', CARD]]),
  };
  const obj = {
    id: 192036465,
    pending: false,
    amount_cents: 19900,
    success: true,
    is_auth: false,
    is_capture: false,
    is_standalone_payment: true,
    is_voided: false,
    is_refunded: false,
    is_3d_secure: true,
    integration_id: CARD,
    has_parent_transaction: false,
    order: { id: 217503754, merchant_order_id: 'ourorder' },
    created_at: '2026-12-24T10:00:00.000000',
    currency: 'EGP',
    error_occured: false,
    owner: 302852,
    source_data: { type: 'card', pan: '2346', sub_type: 'MasterCard' },
  };
  // Computed independently with Node's crypto, from Paymob's documented field order.
  const sign = (values: Record<string, unknown>) =>
    createHmac('sha512', config.hmacSecret)
      .update(
        [
          values['amount_cents'],
          values['created_at'],
          values['currency'],
          values['error_occured'],
          values['has_parent_transaction'],
          values['id'],
          values['integration_id'],
          values['is_3d_secure'],
          values['is_auth'],
          values['is_capture'],
          values['is_refunded'],
          values['is_standalone_payment'],
          values['is_voided'],
          values['order.id'],
          values['owner'],
          values['pending'],
          values['source_data.pan'],
          values['source_data.sub_type'],
          values['source_data.type'],
          values['success'],
        ]
          .map(String)
          .join(''),
      )
      .digest('hex');
  const flat = {
    ...obj,
    'order.id': obj.order.id,
    'source_data.pan': obj.source_data.pan,
    'source_data.sub_type': obj.source_data.sub_type,
    'source_data.type': obj.source_data.type,
  };

  it('signs the documented twenty fields', () => {
    expect(HMAC_FIELDS).toHaveLength(20);
  });

  it('accepts a correctly signed notification', async () => {
    const transaction = await verifyTransaction(config, { type: 'TRANSACTION', obj }, sign(flat));
    expect(transaction).toEqual({
      id: '192036465',
      providerOrderId: '217503754',
      merchantReference: 'ourorder',
      amount: 19900,
      currency: 'EGP',
      integrationId: CARD,
      success: true,
      pending: false,
      refunded: false,
      voided: false,
    });
  });

  it('refuses a tampered or unsigned notification', async () => {
    const hmac = sign(flat);
    const cheaper = { ...obj, amount_cents: 100 };
    expect(await verifyTransaction(config, { type: 'TRANSACTION', obj: cheaper }, hmac)).toBeNull();
    expect(await verifyTransaction(config, { type: 'TRANSACTION', obj }, null)).toBeNull();
    expect(
      await verifyTransaction(config, { type: 'TRANSACTION', obj }, 'ab'.repeat(64)),
    ).toBeNull();
    expect(
      await verifyTransaction(
        { ...config, hmacSecret: 'other' },
        { type: 'TRANSACTION', obj },
        hmac,
      ),
    ).toBeNull();
  });

  it('verifies the signed redirect back from Paymob', async () => {
    const query = new URLSearchParams({
      id: String(obj.id),
      pending: 'false',
      amount_cents: '19900',
      success: 'true',
      is_auth: 'false',
      is_capture: 'false',
      is_standalone_payment: 'true',
      is_voided: 'false',
      is_refunded: 'false',
      is_3d_secure: 'true',
      integration_id: String(CARD),
      has_parent_transaction: 'false',
      order: String(obj.order.id),
      merchant_order_id: 'ourorder',
      created_at: obj.created_at,
      currency: 'EGP',
      error_occured: 'false',
      owner: String(obj.owner),
      'source_data.type': 'card',
      'source_data.pan': '2346',
      'source_data.sub_type': 'MasterCard',
    });
    query.set('hmac', sign(flat));
    expect(await verifyRedirect(config, query)).toMatchObject({
      providerOrderId: '217503754',
      amount: 19900,
      success: true,
    });
    query.set('amount_cents', '100');
    expect(await verifyRedirect(config, query)).toBeNull();
  });

  it('splits a name for billing', () => {
    expect(billingName('Layla Al Haddad', 'l@x.co')).toEqual({
      first_name: 'Layla',
      last_name: 'Al Haddad',
    });
    expect(billingName(null, 'omar@x.co')).toEqual({ first_name: 'omar', last_name: 'omar' });
  });
});

describe('uploaded images', () => {
  const make = (format: 'jpeg' | 'png' | 'webp', width: number, height: number) =>
    sharp({ create: { width, height, channels: 3, background: '#c08080' } })
      .toFormat(format)
      .toBuffer()
      .then((buffer) => new Uint8Array(buffer));

  it.each([
    ['jpeg', 'image/jpeg'],
    ['png', 'image/png'],
    ['webp', 'image/webp'],
  ] as const)('reads %s dimensions from the bytes', async (format, type) => {
    expect(imageInfo(await make(format, 1234, 567))).toMatchObject({
      type,
      width: 1234,
      height: 567,
    });
  });

  it('reads lossless and extended WebP', async () => {
    const lossless = await sharp({
      create: { width: 321, height: 123, channels: 4, background: '#0000' },
    })
      .webp({ lossless: true })
      .toBuffer();
    expect(imageInfo(new Uint8Array(lossless))).toMatchObject({ width: 321, height: 123 });
  });

  it('rejects anything that is not a photo', () => {
    expect(
      imageInfo(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>')),
    ).toBeUndefined();
    expect(imageInfo(new Uint8Array([0xff, 0xd8, 0xff]))).toBeUndefined();
  });
});

describe('photos in Workers KV', () => {
  /** In-memory stand-in for a KV namespace binding. */
  const fakeKv = () => {
    const store = new Map<string, { bytes: Uint8Array; metadata: unknown }>();
    const kv: KvNamespace = {
      put: (key, value, options) => {
        const bytes = new Uint8Array(ArrayBuffer.isView(value) ? value.buffer.slice(0) : value);
        store.set(key, { bytes, metadata: options?.metadata ?? null });
        return Promise.resolve();
      },
      getWithMetadata: (key) => {
        const entry = store.get(key);
        return Promise.resolve({
          value: entry ? new Response(entry.bytes.slice().buffer).body : null,
          metadata: (entry?.metadata ?? null) as never,
        });
      },
      delete: (key) => {
        store.delete(key);
        return Promise.resolve();
      },
    };
    return { kv, store };
  };

  it('stores, reads back and deletes photos with their type and size', async () => {
    const { kv, store } = fakeKv();
    const bucket = new KvBucket(kv);
    const bytes = new Uint8Array([1, 2, 3, 4, 5]);
    await bucket.put('inv/a/b.webp', bytes, { httpMetadata: { contentType: 'image/webp' } });
    await bucket.put('inv/a/c.webp', bytes);

    const object = await bucket.get('inv/a/b.webp');
    expect(object?.size).toBe(5);
    expect(object?.httpMetadata?.contentType).toBe('image/webp');
    expect(new Uint8Array(await new Response(object?.body).arrayBuffer())).toEqual(bytes);
    expect(await bucket.get('inv/a/missing.webp')).toBeNull();

    await bucket.delete(['inv/a/b.webp', 'inv/a/c.webp']);
    expect(store.size).toBe(0);
  });
});

describe('video byte ranges', () => {
  it('reads the ranges Safari asks for', () => {
    expect(byteRange('bytes=0-1', 100)).toEqual({ start: 0, end: 1 });
    expect(byteRange('bytes=10-', 100)).toEqual({ start: 10, end: 99 });
    expect(byteRange('bytes=90-500', 100)).toEqual({ start: 90, end: 99 });
    expect(byteRange('bytes=-20', 100)).toEqual({ start: 80, end: 99 });
    expect(byteRange('bytes=-500', 100)).toEqual({ start: 0, end: 99 });
  });

  it('serves the whole file without a usable range, and refuses one outside it', () => {
    expect(byteRange(null, 100)).toBeUndefined();
    expect(byteRange('bytes=-', 100)).toBeUndefined();
    expect(byteRange('bytes=0-1,5-6', 100)).toBeUndefined();
    expect(byteRange('items=0-1', 100)).toBeUndefined();
    expect(byteRange('bytes=100-', 100)).toBe('unsatisfiable');
    expect(byteRange('bytes=5-2', 100)).toBe('unsatisfiable');
  });
});

describe('crypto helpers', () => {
  it('makes ids of the right shape and PKCE challenges', async () => {
    expect(randomId(12)).toMatch(/^[a-z0-9]{12}$/);
    expect(await pkceChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
  });
});
