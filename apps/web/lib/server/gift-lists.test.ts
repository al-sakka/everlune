import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { type GiftIdea, validateInvitation } from '@everlune/invitation-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GiftRequest } from '../ai/gift-ideas';
import { emptyDraft } from '../editor/draft';
import { toInvitation } from '../editor/to-invitation';
import { signInWithProvider } from './auth';
import { randomId } from './crypto';
import {
  IDEAS_AHEAD,
  type Published,
  readGiftLists,
  WRITES_PER_INVITATION,
  writeGiftLists,
} from './gift-lists';
import { createInvitation, publishInvitation } from './invitations';
import { createLocalPlatform } from './platform/local';

const setup = async () => {
  const { db } = createLocalPlatform({
    dataDir: join(tmpdir(), `everlune-test-${randomId(8)}`),
    migrationsDir: join(import.meta.dirname, '../../migrations'),
    inMemory: true,
  });
  const profile = { provider: 'google', subject: 'g', email: 'a@b.c', name: 'A' } as const;
  const owner = await signInWithProvider(db, profile, 0);
  const id = await createInvitation(db, { draft: emptyDraft(), ownerId: owner.id, now: 0 });
  const published = (bride: 'coffee' | 'music', enabled = true): Published => {
    const draft = emptyDraft('Africa/Cairo');
    draft.bride.fullName = 'Layla Haddad';
    draft.groom.fullName = 'Omar Nasser';
    Object.assign(draft.event, {
      date: '2030-05-01',
      startTime: '18:30',
      venueName: 'The Pearl Garden',
      address: 'Cairo',
    });
    draft.gifts.enabled = enabled;
    draft.gifts.bride.interests = [bride];
    draft.gifts.home.interests = ['kitchen'];
    const result = validateInvitation(toInvitation(draft, 'layla-and-omar').invitation);
    if (!result.ok) throw result.error;
    return { id, invitation: result.value };
  };
  const suggest = vi.fn<(request: GiftRequest) => Promise<GiftIdea[]>>((request) =>
    Promise.resolve([{ name: `${request.recipient} ${request.budget}`, reason: 'Why' }]),
  );
  /** The wishes as they are live. */
  const publish = async (...choice: Parameters<typeof published>) => {
    const live = published(...choice);
    const { invitation: document } = live;
    await publishInvitation(db, { id, slug: 'layla-and-omar', document, now: 0 });
    return live;
  };
  await publish('coffee');
  return { db, published, publish, suggest };
};

describe('gift ideas written ahead', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('writes a list for every answer a guest can give, once', async () => {
    const { db, published, suggest } = await setup();
    await Promise.all([
      writeGiftLists(db, published('coffee'), suggest, 0),
      writeGiftLists(db, published('coffee'), suggest, 0),
    ]);
    expect(suggest).toHaveBeenCalledTimes(9);
    expect(suggest).toHaveBeenCalledWith(expect.objectContaining({ count: IDEAS_AHEAD }));
    const { lists, missing } = await readGiftLists(db, published('coffee'));
    expect(missing).toEqual([]);
    expect(lists.partner1?.small).toEqual([{ name: 'partner1 small', reason: 'Why' }]);
    await writeGiftLists(db, published('coffee'), suggest, 1e6);
    expect(suggest).toHaveBeenCalledTimes(9);
  });

  it('rewrites only the lists whose wishes changed, and never shows the old ones', async () => {
    const { db, published, publish, suggest } = await setup();
    await writeGiftLists(db, published('coffee'), suggest, 0);
    await publish('music');
    const changed = await readGiftLists(db, published('music'));
    expect(changed.lists.partner1).toBeUndefined();
    expect(changed.lists.both?.special).toHaveLength(1);
    suggest.mockClear();
    await writeGiftLists(db, published('music'), suggest, 1);
    expect(suggest.mock.calls.map(([request]) => request.recipient)).toEqual(
      Array.from({ length: 3 }, () => 'partner1'),
    );
  });

  it('keeps what worked when the AI fails, and writes the rest later', async () => {
    const { db, published, suggest } = await setup();
    suggest.mockRejectedValueOnce(new Error('busy'));
    await writeGiftLists(db, published('coffee'), suggest, 0);
    expect((await readGiftLists(db, published('coffee'))).missing).toHaveLength(1);
    await writeGiftLists(db, published('coffee'), suggest, 60_000);
    expect((await readGiftLists(db, published('coffee'))).missing).toEqual([]);
  });

  it('shares the work with a writer that is part of the way through', async () => {
    const { db, published, suggest } = await setup();
    const slow: (() => void)[] = [];
    suggest.mockImplementation(({ recipient }) =>
      recipient === 'both'
        ? new Promise((resolve) =>
            slow.push(() => {
              resolve([]);
            }),
          )
        : Promise.resolve([]),
    );
    const first = writeGiftLists(db, published('coffee'), suggest, 0);
    await vi.waitFor(async () => {
      expect((await readGiftLists(db, published('coffee'))).missing).toHaveLength(3);
    });
    await writeGiftLists(db, published('coffee'), suggest, 1);
    expect(suggest).toHaveBeenCalledTimes(9);
    slow.forEach((finish) => {
      finish();
    });
    await first;
    expect((await readGiftLists(db, published('coffee'))).missing).toEqual([]);
  });

  it('a slow writer never replaces the lists of newer wishes', async () => {
    const { db, published, publish, suggest } = await setup();
    const slow: (() => void)[] = [];
    suggest.mockImplementation(
      () =>
        new Promise((resolve) =>
          slow.push(() => {
            resolve([]);
          }),
        ),
    );
    const old = writeGiftLists(db, published('coffee'), suggest, 0);
    await vi.waitFor(() => {
      expect(slow).toHaveLength(9);
    });
    await publish('music');
    suggest.mockResolvedValue([{ name: 'New', reason: 'Why' }]);
    await writeGiftLists(db, published('music'), suggest, 1);
    slow.forEach((finish) => {
      finish();
    });
    await old;
    const { lists, missing } = await readGiftLists(db, published('music'));
    expect(lists.partner1?.small?.[0]?.name).toBe('New');
    // The lists both have in common were still good.
    expect(missing).toEqual([]);
  });

  it('writes nothing for couples who offer none, nor without end', async () => {
    const { db, published, suggest } = await setup();
    await writeGiftLists(db, published('coffee', false), suggest, 0);
    expect(suggest).not.toHaveBeenCalled();
    suggest.mockRejectedValue(new Error('down'));
    for (let n = 0; n < WRITES_PER_INVITATION + 3; n += 1) {
      await writeGiftLists(db, published('coffee'), suggest, n * 60_000);
    }
    expect(suggest).toHaveBeenCalledTimes(WRITES_PER_INVITATION * 9);
  });
});
