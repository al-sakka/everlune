import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyDraft } from '../editor/draft';
import { allow, signInWithEmail, signInWithProvider } from './auth';
import { randomId } from './crypto';
import { type Email, emailsPerDay, sendEmail } from './email';
import { DAILY_EMAILS } from './email-codes';
import { createInvitation } from './invitations';
import { createLocalPlatform } from './platform/local';
import { sendWelcome, welcomesUntil } from './welcome';
import { greetingName, welcomeEmail } from './welcome-email';

const DAY = 24 * 60 * 60 * 1000;

const setUp = async () => {
  const { db } = createLocalPlatform({
    dataDir: join(tmpdir(), `everlune-test-${randomId(8)}`),
    migrationsDir: join(import.meta.dirname, '../../migrations'),
    inMemory: true,
  });
  const sent: Email[] = [];
  const user = await signInWithEmail(db, 'layla@example.com', 0);
  const welcome = (options: Partial<Parameters<typeof sendWelcome>[1]> = {}) =>
    sendWelcome(db, {
      user,
      now: 1,
      send: (email) => {
        sent.push(email);
        return Promise.resolve(true);
      },
      ...options,
    });
  return { db, user, sent, welcome };
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the welcome email', () => {
  it('is sent once in a lifetime, however someone signs in', async () => {
    const { db, sent, welcome } = await setUp();
    expect((await Promise.all([welcome(), welcome()])).filter(Boolean)).toHaveLength(1);
    const google = { provider: 'google', subject: 'g', email: 'Layla@Example.com' } as const;
    const user = await signInWithProvider(db, { ...google, name: 'Layla' }, 2);
    expect(await welcome({ user, now: 400 * DAY })).toBe(false);
    expect(sent).toHaveLength(1);
    // Even with a new account at the same address; and the address itself is not kept.
    await db.prepare('DELETE FROM oauth_accounts').run();
    await db.prepare('DELETE FROM users').run();
    const again = await signInWithEmail(db, 'layla@example.com', 3);
    expect(await welcome({ user: again })).toBe(false);
    const rows = await db.prepare('SELECT * FROM welcome_emails').all();
    expect(JSON.stringify(rows.results)).not.toContain('layla');
  });

  it('is tried again at the next sign-in when it could not be sent', async () => {
    const { sent, welcome } = await setUp();
    expect(await welcome({ send: () => Promise.resolve(false) })).toBe(false);
    expect(await welcome()).toBe(true);
    expect(sent[0]?.idempotencyKey).toMatch(/^welcome-/);
  });

  it('counts as sent when Resend already has it', async () => {
    const fetch = vi.fn(() => Promise.resolve(new Response(null, { status: 409 })));
    vi.stubGlobal('fetch', fetch);
    const config = { apiKey: 'key', apiBase: 'https://resend.test' };
    const { welcome } = await setUp();
    expect(await welcome({ send: (email) => sendEmail(config, email) })).toBe(true);
    expect(await welcome()).toBe(false);
  });

  it('follows the Resend plan', () => {
    expect(emailsPerDay({ NODE_ENV: 'test' })).toBe(100);
    expect(emailsPerDay({ NODE_ENV: 'test', RESEND_DAILY_LIMIT: 'many' })).toBe(100);
    expect(emailsPerDay({ NODE_ENV: 'test', RESEND_DAILY_LIMIT: '1600' })).toBe(1600);
  });

  it('leaves the end of a busy day to sign-in codes', async () => {
    const { db, welcome } = await setUp();
    for (let n = 0; n < welcomesUntil(); n += 1) await allow(db, DAILY_EMAILS, 90, DAY, 1);
    expect(await welcome()).toBe(false);
    expect(await welcome({ now: 1 + DAY })).toBe(true);
  });

  it('opens on the design they chose, and leads to where they are', async () => {
    const { db, user, sent, welcome } = await setUp();
    await createInvitation(db, { draft: emptyDraft(), ownerId: user.id, now: 0 });
    await welcome({ look: { template: 'pearl', mood: 'dark' } });
    const html = sent[0]?.html ?? '';
    expect(html).toContain('hero-pearl.jpg');
    expect(html).toContain('https://everlune.me/showcase/pearl-dark');
    expect(html).toContain('https://everlune.me/account');
    expect(html).not.toContain('199 EGP');

    const fresh = welcomeEmail({
      to: 'a@example.com',
      name: null,
      look: { template: 'deco', mood: 'dark' },
      hasInvitation: false,
    });
    expect(fresh.html).toContain('https://everlune.me/create?template=deco&amp;mode=dark');
    expect(fresh.html).toContain('199 EGP');
    expect(fresh.subject).toBe('You are invited');
  });

  it('greets people as a letter would, and never lets a name become markup', () => {
    expect(greetingName('Layla Haddad')).toBe('Layla');
    expect(greetingName('عبد الله أحمد')).toBe('عبد الله أحمد');
    for (const none of [null, '  ', '42', 'https://x.example', 'a'.repeat(41)]) {
      expect(greetingName(none)).toBeUndefined();
    }
    const { html } = welcomeEmail({
      to: 'a@example.com',
      name: '<img/onerror=x>',
      hasInvitation: false,
    });
    expect(html).not.toContain('<img/onerror');
    // Gmail hides the rest of anything longer.
    expect(Buffer.byteLength(html)).toBeLessThan(60_000);
  });
});
