import { join } from 'node:path';
import { tmpdir } from 'node:os';
import type { Invitation } from '@everlune/invitation-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type Draft, awaitsPortrait, emptyDraft, portraitSource, readDraft } from '../editor/draft';
import { toInvitation } from '../editor/to-invitation';
import { signInWithProvider } from './auth';
import { randomId } from './crypto';
import {
  addMedia,
  createInvitation,
  findPublished,
  getInvitation,
  publishInvitation,
  saveDraft,
} from './invitations';
import { createLocalPlatform } from './platform/local';
import { paintPublished } from './portrait';

vi.mock('server-only', () => ({}));
/** A 1×1 PNG: enough for the size to be read. */
const PNG = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  ),
  (c) => c.charCodeAt(0),
);
const paint = vi.hoisted(() => vi.fn<() => Promise<{ bytes: Uint8Array }>>());
vi.mock('@/lib/ai/childhood-portrait', async (original) => ({
  ...(await original<object>()),
  workersAiFromEnv: () => ({ accountId: 'a', apiToken: 't' }),
  generateChildhoodPortrait: paint,
}));

const setup = async () => {
  const platform = createLocalPlatform({
    dataDir: join(tmpdir(), `everlune-test-${randomId(8)}`),
    migrationsDir: join(import.meta.dirname, '../../migrations'),
    inMemory: true,
  });
  const { db, media } = platform;
  const profile = { provider: 'google', subject: 'g', email: 'a@b.c', name: 'A' } as const;
  const owner = await signInWithProvider(db, profile, 0);
  const draft: Draft = emptyDraft('Africa/Cairo');
  const id = await createInvitation(db, { draft, ownerId: owner.id, now: 0 });
  for (const who of ['bride', 'groom'] as const) {
    const key = `inv/${id}/${who}.png`;
    await media.put(key, PNG);
    await addMedia(db, {
      key,
      invitationId: id,
      contentType: 'image/png',
      width: 1,
      height: 1,
      private: true,
      bytes: PNG.length,
      now: 0,
    });
    draft.childhood[who] = { key, width: 1, height: 1 };
  }
  draft.childhood.consent = true;
  // As publishing leaves it.
  draft.childhood.awaited = portraitSource(draft);
  draft.bride.fullName = 'Layla Haddad';
  draft.groom.fullName = 'Omar Nasser';
  draft.story.paragraphs = ['We met in Cairo.'];
  await saveDraft(db, id, draft, 0);
  const document = toInvitation(draft, 'layla-and-omar').invitation;
  Object.assign(document.event, {
    date: '2030-05-01',
    startTime: '18:30',
    venue: { name: 'The Pearl Garden', address: 'Cairo' },
  });
  await publishInvitation(db, { id, slug: 'layla-and-omar', document, now: 1 });
  const story = async () => {
    const { sections } = (await findPublished(db, 'layla-and-omar')) as Invitation;
    return sections.flatMap((section) => (section.type === 'story' ? [section.data] : []))[0];
  };
  return { platform, db, id, draft, story };
};

describe('the portrait of a published invitation', () => {
  beforeEach(() => {
    paint.mockReset().mockResolvedValue({ bytes: PNG });
  });

  it('joins the live invitation, without the edits that are not published yet', async () => {
    const { platform, db, id, draft, story } = await setup();
    expect((await story())?.childhood).toBeUndefined();
    paint.mockImplementation(async () => {
      // The couple goes on editing while it is painted.
      await saveDraft(db, id, { ...draft, story: { ...draft.story, title: 'Unpublished' } }, 1);
      return { bytes: PNG };
    });
    const { result, slug } = await paintPublished(platform, id, 0);
    expect(result.status).toBe('ready');
    expect(slug).toBe('layla-and-omar');
    const published = await story();
    expect(published?.childhood).toMatchObject({ width: 1, alt: 'Layla & Omar as children' });
    expect(published?.title).not.toBe('Unpublished');
    const saved = readDraft((await getInvitation(db, id))?.draft);
    expect(saved.story.title).toBe('Unpublished');
    expect(saved.childhood.portrait).toBeDefined();
    expect(saved.childhood.awaited).toBeUndefined();
  });

  it('is painted once at a time, and can be tried again after a failure', async () => {
    const { platform, id } = await setup();
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const both = await Promise.all([
      paintPublished(platform, id, 0),
      paintPublished(platform, id, 0),
    ]);
    expect(both.map(({ result }) => result.status).sort()).toEqual(['pending', 'ready']);
    expect(paint).toHaveBeenCalledTimes(1);

    const second = await setup();
    paint.mockRejectedValueOnce(new Error('busy'));
    expect((await paintPublished(second.platform, second.id, 0)).result.status).toBe('failed');
    // Still wanted: the next visit to the editor asks again.
    expect(awaitsPortrait(readDraft((await getInvitation(second.db, second.id))?.draft))).toBe(
      true,
    );
    expect((await paintPublished(second.platform, second.id, 1)).result.status).toBe('ready');
    errors.mockRestore();
  });
});
