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
import { createInvitation } from './invitations';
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
  return { db, published, suggest };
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
    const { db, published, suggest } = await setup();
    await writeGiftLists(db, published('coffee'), suggest, 0);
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
