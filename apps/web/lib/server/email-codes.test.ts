import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { codeDigits } from '../code-digits';
import { signInWithEmail, signInWithProvider } from './auth';
import { randomId } from './crypto';
import { type Email, emailFromEnv, sendEmail } from './email';
import {
  awaitedCode,
  checkCode,
  CODE_TTL_MS,
  CODES_PER_ADDRESS,
  CODES_PER_EMAIL,
  readEmail,
  sendCode,
  TRIES_PER_CODE,
} from './email-codes';
import { createLocalPlatform } from './platform/local';

const setup = () => {
  const { db } = createLocalPlatform({
    dataDir: join(tmpdir(), `everlune-test-${randomId(8)}`),
    migrationsDir: join(import.meta.dirname, '../../migrations'),
    inMemory: true,
  });
  const inbox: Email[] = [];
  const ask = async (options: Partial<Parameters<typeof sendCode>[1]> = {}) => {
    const result = await sendCode(db, {
      email: 'layla@example.com',
      address: '1.1.1.1',
      now: 0,
      send: (email) => {
        inbox.push(email);
        return Promise.resolve(true);
      },
      ...options,
    });
    const token = result.status === 'sent' ? result.token : '';
    const minutes = result.status === 'busy' ? result.minutes : undefined;
    return { status: result.status, minutes, token, code: inbox.at(-1)?.subject.slice(0, 6) ?? '' };
  };
  return { db, inbox, ask };
};
const wrong = (code: string) => (code === '000000' ? '111111' : '000000');

describe('sign-in codes by email', () => {
  it('works once, in the browser that asked', async () => {
    const { db, inbox, ask } = setup();
    const { token, code } = await ask();
    expect(code).toMatch(/^\d{6}$/);
    expect(inbox[0]?.text).toContain(code);
    expect(await awaitedCode(db, token, 1)).toEqual({
      email: 'layla@example.com',
      remember: false,
    });
    expect(await checkCode(db, { token: 'another', code, now: 1 })).toEqual({ status: 'over' });
    const both = await Promise.all([
      checkCode(db, { token, code, now: 1 }),
      checkCode(db, { token, code, now: 1 }),
    ]);
    expect(both.map(({ status }) => status).sort()).toEqual(['over', 'right']);
    // Nothing in the database gives the code or the token away.
    const { token: next, code: secret } = await ask();
    const rows = JSON.stringify((await db.prepare('SELECT * FROM email_codes').all()).results);
    expect(rows).not.toContain(secret);
    expect(rows).not.toContain(next);
  });

  it('stops after a few wrong answers, even with the right one', async () => {
    const { db, ask } = setup();
    const { token, code } = await ask();
    for (let n = 1; n < TRIES_PER_CODE; n += 1) {
      const check = await checkCode(db, { token, code: wrong(code), now: 1 });
      expect(check.status).toBe('wrong');
    }
    expect((await checkCode(db, { token, code: wrong(code), now: 1 })).status).toBe('over');
    expect((await checkCode(db, { token, code, now: 1 })).status).toBe('over');
    expect(await awaitedCode(db, token, 1)).toBeUndefined();
  });

  it('expires, and is replaced by a newer one from the same browser only', async () => {
    const { db, ask } = setup();
    const old = await ask();
    const late = { token: old.token, code: old.code, now: CODE_TTL_MS };
    expect((await checkCode(db, late)).status).toBe('over');
    // Someone else asking for the same address does not end this attempt.
    await ask({ address: '2.2.2.2' });
    expect(await awaitedCode(db, old.token, 1)).toBeDefined();
    const newer = await ask({ previous: old.token });
    expect(await awaitedCode(db, old.token, 1)).toBeUndefined();
    expect((await checkCode(db, { ...newer, now: 1 })).status).toBe('right');
  });

  it('is limited per visitor and per inbox', async () => {
    const { ask, inbox } = setup();
    for (let n = 0; n < CODES_PER_EMAIL; n += 1) {
      expect((await ask({ address: `10.0.0.${String(n)}` })).status).toBe('sent');
    }
    const refused = await ask({ address: '10.0.1.1', now: 20 * 60_000 });
    expect(refused).toMatchObject({ status: 'busy', minutes: 40 });
    for (let n = 0; n < CODES_PER_ADDRESS; n += 1) {
      expect((await ask({ email: `guest${String(n)}@example.com` })).status).toBe('sent');
    }
    expect((await ask({ email: 'one-more@example.com' })).status).toBe('busy');
    expect(inbox).toHaveLength(CODES_PER_EMAIL + CODES_PER_ADDRESS);
  });

  it('does not hold signing in often against the owner of the inbox', async () => {
    const { db, ask } = setup();
    for (let n = 0; n < CODES_PER_EMAIL + 2; n += 1) {
      const { status, token, code } = await ask();
      expect(status).toBe('sent');
      expect((await checkCode(db, { token, code, now: 1 })).status).toBe('right');
    }
  });

  it('leaves nothing behind when the email cannot be sent', async () => {
    const { db, ask } = setup();
    expect((await ask({ send: () => Promise.resolve(false) })).status).toBe('failed');
    expect((await db.prepare('SELECT * FROM email_codes').all()).results).toEqual([]);
  });

  it('opens the same account as Google with that address', async () => {
    const { db } = setup();
    const profile = { provider: 'google', subject: 'g', email: 'Layla@Example.com' } as const;
    const google = await signInWithProvider(db, { ...profile, name: 'Layla' }, 0);
    expect(await signInWithEmail(db, 'layla@example.com', 1)).toEqual(google);
    const omar = await signInWithEmail(db, 'omar@example.com', 2);
    expect(omar.name).toBeNull();
    const later = { provider: 'google', subject: 'o', email: 'omar@example.com' } as const;
    const linked = await signInWithProvider(db, { ...later, name: 'Omar' }, 3);
    expect(linked).toEqual({ ...omar, name: 'Omar' });
  });

  it('reads addresses and codes as people type them', () => {
    expect(readEmail('  Layla@Example.COM ')).toBe('layla@example.com');
    for (const bad of ['', 'layla', 'a@b', 'a@b.co\nbcc: x@y.z', null, 5]) {
      expect(readEmail(bad)).toBeUndefined();
    }
    expect(codeDigits(' 123-456 ')).toBe('123456');
    expect(codeDigits('١٢٣٤٥٦')).toBe('123456');
    expect(codeDigits('۱۲۳۴۵۶')).toBe('123456');
    expect(codeDigits('none')).toBe('');
  });
});

describe('email through Resend', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  const email = { to: 'layla@example.com', subject: 'Hi', text: 'Hi', html: '<p>Hi</p>' };

  it('is off without a key', () => {
    expect(emailFromEnv({ NODE_ENV: 'test' })).toBeUndefined();
    expect(emailFromEnv({ NODE_ENV: 'test', RESEND_API_KEY: ' ' })).toBeUndefined();
  });

  it('sends from Everlune, and reports failures without the address', async () => {
    const config = emailFromEnv({ NODE_ENV: 'test', RESEND_API_KEY: 'key' });
    if (!config) throw new Error('no config');
    const fetched = vi.fn<typeof fetch>(() => Promise.resolve(Response.json({ id: '1' })));
    vi.stubGlobal('fetch', fetched);
    expect(await sendEmail(config, email)).toBe(true);
    const [url, init] = fetched.mock.calls[0] ?? [];
    expect(url).toBe('https://api.resend.com/emails');
    expect(JSON.parse(init?.body as string)).toEqual({
      from: 'Everlune <info@everlune.me>',
      ...email,
    });

    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fetched.mockResolvedValueOnce(Response.json({ message: email.to }, { status: 422 }));
    expect(await sendEmail(config, email)).toBe(false);
    fetched.mockRejectedValueOnce(new Error(email.to));
    expect(await sendEmail(config, email)).toBe(false);
    expect(JSON.stringify(logged.mock.calls)).not.toContain(email.to);
  });
});
