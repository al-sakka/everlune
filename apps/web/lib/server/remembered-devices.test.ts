import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { createSession, signInWithEmail, userForSession } from './auth';
import { randomId } from './crypto';
import { createLocalPlatform } from './platform/local';
import {
  forgetDevice,
  REMEMBER_MS,
  rememberDevice,
  rememberedUntil,
  signOutEverywhere,
  userForDevice,
} from './remembered-devices';

const setUp = async () => {
  const { db } = createLocalPlatform({
    dataDir: join(tmpdir(), `everlune-test-${randomId(8)}`),
    migrationsDir: join(import.meta.dirname, '../../migrations'),
    inMemory: true,
  });
  const layla = await signInWithEmail(db, 'layla@example.com', 0);
  const omar = await signInWithEmail(db, 'omar@example.com', 0);
  const known = async (token: string, email = 'layla@example.com', now = 1) =>
    (await userForDevice(db, { token, email, now }))?.id;
  return { db, layla, omar, known };
};

describe('remembered devices', () => {
  it('open the account they were remembered for, with its own address only', async () => {
    const { db, layla, known } = await setUp();
    const token = await rememberDevice(db, { userId: layla.id, now: 0 });
    expect(await known(token)).toBe(layla.id);
    expect(await known(token, 'omar@example.com')).toBeUndefined();
    expect(await known('a guess')).toBeUndefined();
    const rows = await db.prepare('SELECT * FROM remembered_devices').all();
    expect(JSON.stringify(rows.results)).not.toContain(token);
  });

  it('need a code again after 90 days, however often they were used', async () => {
    const { db, layla, known } = await setUp();
    const token = await rememberDevice(db, { userId: layla.id, now: 0 });
    expect(await known(token, 'layla@example.com', REMEMBER_MS - 1)).toBe(layla.id);
    expect(await known(token, 'layla@example.com', REMEMBER_MS)).toBeUndefined();
    const ask = { token, userId: layla.id };
    expect(await rememberedUntil(db, { ...ask, now: 1 })).toBe(REMEMBER_MS);
    expect(await rememberedUntil(db, { ...ask, now: REMEMBER_MS })).toBeUndefined();
  });

  it('keep one account at a time, and can be forgotten', async () => {
    const { db, layla, omar, known } = await setUp();
    const first = await rememberDevice(db, { userId: layla.id, now: 0 });
    const second = await rememberDevice(db, { userId: omar.id, previous: first, now: 0 });
    expect(await known(first)).toBeUndefined();
    expect(await rememberedUntil(db, { token: second, userId: layla.id, now: 1 })).toBeUndefined();
    expect(await known(second, 'omar@example.com')).toBe(omar.id);
    await forgetDevice(db, second);
    expect(await known(second, 'omar@example.com')).toBeUndefined();
  });

  it('are all forgotten, and signed out, when signing out everywhere', async () => {
    const { db, layla, omar, known } = await setUp();
    const phone = await rememberDevice(db, { userId: layla.id, now: 0 });
    const session = await createSession(db, layla.id, 0);
    const other = await createSession(db, omar.id, 0);
    await signOutEverywhere(db, layla.id);
    expect(await known(phone)).toBeUndefined();
    expect(await userForSession(db, session, 1)).toBeNull();
    expect((await userForSession(db, other, 1))?.id).toBe(omar.id);
  });
});
