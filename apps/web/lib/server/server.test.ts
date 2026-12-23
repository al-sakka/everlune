import { join } from 'node:path';
import { tmpdir } from 'node:os';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { emptyDraft } from '../editor/draft';
import {
  CODE_ATTEMPTS,
  CODE_TTL_MS,
  allow,
  authSecret,
  createSession,
  deleteSession,
  issueLoginCode,
  userForSession,
  verifyLoginCode,
} from './auth';
import { randomCode, randomId, safeEqual } from './crypto';
import { imageInfo } from './image-info';
import {
  checkSlug,
  claimInvitation,
  createInvitation,
  findPublished,
  getInvitation,
  publishInvitation,
  suggestSlug,
} from './invitations';
import { createLocalPlatform } from './platform/local';

const platform = () =>
  createLocalPlatform({
    dataDir: join(tmpdir(), `everlune-test-${randomId(8)}`),
    migrationsDir: join(import.meta.dirname, '../../migrations'),
    inMemory: true,
  });

const SECRET = 'x'.repeat(40);
const fixtureIds = new Set(['en-showcase']);

describe('sign-in codes', () => {
  it('signs in with the emailed code, once', async () => {
    const { db } = platform();
    const issued = await issueLoginCode(db, { email: 'a@b.co', secret: SECRET, now: 0 });
    if (!issued.ok) throw new Error('not issued');
    expect(issued.code).toMatch(/^\d{6}$/);
    const first = await verifyLoginCode(db, {
      email: 'a@b.co',
      code: issued.code,
      secret: SECRET,
      now: 1,
    });
    expect(first.ok && first.user.email).toBe('a@b.co');
    const again = await verifyLoginCode(db, {
      email: 'a@b.co',
      code: issued.code,
      secret: SECRET,
      now: 2,
    });
    expect(again).toEqual({ ok: false, reason: 'expired' });
  });

  it('rejects wrong codes, then locks the code after too many attempts', async () => {
    const { db } = platform();
    const issued = await issueLoginCode(db, { email: 'a@b.co', secret: SECRET, now: 0 });
    if (!issued.ok) throw new Error('not issued');
    const wrong = issued.code === '000000' ? '111111' : '000000';
    for (let i = 0; i < CODE_ATTEMPTS; i += 1) {
      expect(
        await verifyLoginCode(db, { email: 'a@b.co', code: wrong, secret: SECRET, now: 1 }),
      ).toEqual({
        ok: false,
        reason: 'invalid',
      });
    }
    const right = await verifyLoginCode(db, {
      email: 'a@b.co',
      code: issued.code,
      secret: SECRET,
      now: 2,
    });
    expect(right).toEqual({ ok: false, reason: 'expired' });
  });

  it('expires codes and throttles requests', async () => {
    const { db } = platform();
    const issued = await issueLoginCode(db, { email: 'a@b.co', secret: SECRET, now: 0 });
    if (!issued.ok) throw new Error('not issued');
    expect(await issueLoginCode(db, { email: 'a@b.co', secret: SECRET, now: 1000 })).toEqual({
      ok: false,
      reason: 'too-soon',
    });
    const late = await verifyLoginCode(db, {
      email: 'a@b.co',
      code: issued.code,
      secret: SECRET,
      now: CODE_TTL_MS + 1,
    });
    expect(late).toEqual({ ok: false, reason: 'expired' });
  });

  it('keeps sessions until they expire or are deleted', async () => {
    const { db } = platform();
    const issued = await issueLoginCode(db, { email: 'a@b.co', secret: SECRET, now: 0 });
    if (!issued.ok) throw new Error('not issued');
    const result = await verifyLoginCode(db, {
      email: 'a@b.co',
      code: issued.code,
      secret: SECRET,
      now: 0,
    });
    if (!result.ok) throw new Error('not verified');
    const token = await createSession(db, result.user.id, 0);
    expect(await userForSession(db, token, 1)).toEqual(result.user);
    expect(await userForSession(db, `${token}x`, 1)).toBeNull();
    await deleteSession(db, token);
    expect(await userForSession(db, token, 2)).toBeNull();
  });

  it('generates and keeps a signing secret when none is configured', async () => {
    const { db } = platform();
    const secret = await authSecret(db);
    expect(secret.length).toBeGreaterThanOrEqual(40);
    expect(await authSecret(db)).toBe(secret);
    expect(await authSecret(db, SECRET)).toBe(SECRET);
  });

  it('rate-limits in fixed windows', async () => {
    const { db } = platform();
    const results = [];
    for (let i = 0; i < 4; i += 1) results.push(await allow(db, 'k', 3, 1000, i));
    expect(results).toEqual([true, true, true, false]);
    expect(await allow(db, 'k', 3, 1000, 2000)).toBe(true);
  });
});

describe('invitations', () => {
  it('creates, claims and publishes at a unique link', async () => {
    const { db } = platform();
    const id = await createInvitation(db, {
      draft: emptyDraft(),
      ownerId: null,
      editorKeyHash: 'h',
      now: 0,
    });
    const issued = await issueLoginCode(db, { email: 'a@b.co', secret: SECRET, now: 0 });
    if (!issued.ok) throw new Error('not issued');
    const signedIn = await verifyLoginCode(db, {
      email: 'a@b.co',
      code: issued.code,
      secret: SECRET,
      now: 0,
    });
    if (!signedIn.ok) throw new Error('not verified');
    await claimInvitation(db, id, signedIn.user.id);
    expect(await getInvitation(db, id)).toMatchObject({
      ownerId: signedIn.user.id,
      editorKeyHash: null,
    });

    expect(await checkSlug(db, 'layla-and-omar', { fixtureIds })).toBeNull();
    await publishInvitation(db, { id, slug: 'layla-and-omar', document: { hello: 1 }, now: 5 });
    expect(await findPublished(db, 'layla-and-omar')).toEqual({ hello: 1 });
    expect(await checkSlug(db, 'layla-and-omar', { fixtureIds })).toBe('taken');
    expect(await checkSlug(db, 'layla-and-omar', { fixtureIds, exceptId: id })).toBeNull();
    expect(await suggestSlug(db, ['Layla', 'Omar'], { fixtureIds })).toBe('layla-and-omar-2');
  });

  it('refuses malformed, reserved and sample links', async () => {
    const { db } = platform();
    expect(await checkSlug(db, 'Layla & Omar', { fixtureIds })).toBe('format');
    expect(await checkSlug(db, 'ab', { fixtureIds })).toBe('format');
    expect(await checkSlug(db, 'create', { fixtureIds })).toBe('reserved');
    expect(await checkSlug(db, 'en-showcase', { fixtureIds })).toBe('reserved');
    expect(await suggestSlug(db, ['Zoë', 'José'], { fixtureIds })).toBe('zoe-and-jose');
    expect(await suggestSlug(db, ['ليلى', ''], { fixtureIds })).toBe('our-wedding');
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

describe('crypto helpers', () => {
  it('makes codes and ids of the right shape', () => {
    expect(randomCode()).toMatch(/^\d{6}$/);
    expect(randomId(12)).toMatch(/^[a-z0-9]{12}$/);
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
  });
});
