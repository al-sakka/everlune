import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type GiftIdea, type Gifts, validateInvitation } from '@everlune/invitation-core';
import type { GiftRequest } from '../ai/gift-ideas';
import { emptyDraft } from '../editor/draft';
import { toInvitation } from '../editor/to-invitation';
import {
  giftList,
  type GiftListRequest,
  LISTS_PER_DAY,
  LISTS_PER_HOUR,
  LISTS_PER_INVITATION,
  wishFor,
} from './gift-endpoint';
import { randomId } from './crypto';
import { createLocalPlatform } from './platform/local';

const published = (enabled = true) => {
  const draft = emptyDraft('Africa/Cairo');
  draft.bride.fullName = 'Layla Haddad';
  draft.groom.fullName = 'Omar Khalil';
  Object.assign(draft.event, {
    date: '2031-06-12',
    startTime: '18:30',
    venueName: 'The Pearl Garden',
    address: 'Cairo',
  });
  draft.gifts.enabled = enabled;
  draft.gifts.groom = { interests: ['coffee'], note: 'Has a grinder' };
  const result = validateInvitation(toInvitation(draft, 'layla-and-omar').invitation);
  if (!result.ok) throw result.error;
  return { id: 'inv1', invitation: result.value };
};

const setup = () => {
  const { db } = createLocalPlatform({
    dataDir: join(tmpdir(), `everlune-test-${randomId(8)}`),
    migrationsDir: join(import.meta.dirname, '../../migrations'),
    inMemory: true,
  });
  const ideas: GiftIdea[] = [{ name: 'Coffee beans', reason: 'For slow mornings.' }];
  const suggest = vi.fn<(request: GiftRequest) => Promise<GiftIdea[]>>(() =>
    Promise.resolve(ideas),
  );
  const ask = (overrides: Partial<GiftListRequest> = {}) =>
    giftList({
      db,
      published: published(),
      body: { recipient: 'partner2', budget: 'medium' },
      address: '1.1.1.1',
      now: 0,
      suggest,
      ...overrides,
    });
  return { db, ask, suggest, ideas };
};

describe('gift ideas for guests', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('asks the AI with the couple’s wishes for whoever the gift is for', async () => {
    const { ask, suggest, ideas } = setup();
    expect(await ask()).toEqual({ status: 200, body: { ok: true, ideas } });
    expect(suggest).toHaveBeenCalledWith({
      recipient: 'partner2',
      budget: 'medium',
      seen: [],
      wish: { interests: ['coffee'], note: 'Has a grinder' },
      timeZone: 'Africa/Cairo',
      locale: 'en',
    });
  });

  it('refuses bad requests, unpublished invitations and couples who did not ask for it', async () => {
    const { ask, suggest } = setup();
    expect((await ask({ body: { recipient: 'me', budget: 'medium' } })).status).toBe(400);
    const seen = ['x'.repeat(81)];
    expect((await ask({ body: { recipient: 'both', budget: 'small', seen } })).status).toBe(400);
    expect((await ask({ published: undefined })).status).toBe(404);
    expect((await ask({ published: published(false) })).status).toBe(404);
    expect((await ask({ suggest: undefined })).status).toBe(503);
    expect(suggest).not.toHaveBeenCalled();
  });

  it('answers politely when the AI fails', async () => {
    const { ask } = setup();
    const outcome = await ask({ suggest: () => Promise.reject(new Error('daily limit')) });
    expect(outcome).toEqual({ status: 502, body: { ok: false, error: 'unavailable' } });
  });

  it('limits an address, an invitation and the whole site', async () => {
    const { db, ask } = setup();
    for (let n = 0; n < LISTS_PER_HOUR; n += 1) expect((await ask()).status).toBe(200);
    expect((await ask()).status).toBe(429);
    expect((await ask({ address: '2.2.2.2' })).status).toBe(200);
    // Refused requests of one guest did not count towards the invitation.
    const count = async (key: string) =>
      (
        await db
          .prepare('SELECT count FROM rate_limits WHERE key = ?')
          .bind(key)
          .first<{ count: number }>()
      )?.count;
    expect(await count('gifts:inv1')).toBe(LISTS_PER_HOUR + 1);

    const fill = (key: string, to: number) =>
      db.prepare('UPDATE rate_limits SET count = ? WHERE key = ?').bind(to, key).run();
    await fill('gifts:inv1', LISTS_PER_INVITATION);
    expect((await ask({ address: '3.3.3.3' })).status).toBe(429);
    await fill('gifts:inv1', 0);
    await fill('gifts', LISTS_PER_DAY);
    expect((await ask({ address: '4.4.4.4' })).status).toBe(429);
  });

  it('falls back to the home, and combines the two of them for a gift to both', () => {
    const none = { interests: [] };
    const gifts: Gifts = {
      partner1: { interests: ['reading', 'coffee'], note: 'Gold, not silver' },
      partner2: none,
      home: { interests: ['kitchen'] },
    };
    expect(wishFor(gifts, 'partner1')).toBe(gifts.partner1);
    expect(wishFor(gifts, 'partner2')).toBe(gifts.home);
    expect(wishFor(gifts, 'both')).toBe(gifts.home);
    expect(wishFor({ ...gifts, partner2: { interests: ['coffee'] }, home: none }, 'both')).toEqual({
      interests: ['reading', 'coffee'],
      note: 'The bride: Gold, not silver',
    });
  });
});
