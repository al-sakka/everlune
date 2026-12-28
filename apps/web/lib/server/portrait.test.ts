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
  getMedia,
  listMedia,
  publishInvitation,
  removeUnusedMedia,
  saveDraft,
} from './invitations';
import { createLocalPlatform } from './platform/local';
import { joinFinishedPortrait, paintPublished } from './portrait';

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
  const upload = async (name: string) => {
    const key = `inv/${id}/${name}.png`;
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
    return { key, width: 1, height: 1 };
  };
  draft.childhood.bride = await upload('bride');
  draft.childhood.groom = await upload('groom');
  draft.childhood.consent = true;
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
  const awaited = portraitSource(draft);
  const publish = () =>
    publishInvitation(db, { id, slug: 'layla-and-omar', document, awaited, now: 1 });
  await publish();
  const story = async () => {
    const { sections } = (await findPublished(db, 'layla-and-omar')) as Invitation;
    return sections.flatMap((section) => (section.type === 'story' ? [section.data] : []))[0];
  };
  return { platform, db, id, draft, document, upload, story, awaited, publish };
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

  it('joins the live invitation when the photos in the draft change meanwhile', async () => {
    const { platform, db, id, draft, upload, story, awaited } = await setup();
    const other = await upload('other');
    paint.mockImplementation(async () => {
      await saveDraft(db, id, { ...draft, childhood: { ...draft.childhood, bride: other } }, 1);
      return { bytes: PNG };
    });
    const { result } = await paintPublished(platform, id, 0);
    expect(result).toMatchObject({ status: 'ready', portrait: { source: awaited } });
    expect((await story())?.childhood).toBeDefined();
    const { childhood } = readDraft((await getInvitation(db, id))?.draft);
    expect(childhood.bride?.key).toBe(other.key);
    expect(childhood.portrait).toBeUndefined();
    expect(childhood.awaited).toBeUndefined();
  });

  it('is not used once permission is withdrawn', async () => {
    const { platform, db, id, draft, story } = await setup();
    paint.mockImplementation(async () => {
      await saveDraft(db, id, { ...draft, childhood: { ...draft.childhood, consent: false } }, 1);
      return { bytes: PNG };
    });
    expect((await paintPublished(platform, id, 0)).result.status).toBe('none');
    expect((await story())?.childhood).toBeUndefined();
    // Nor left where anyone could open it.
    expect((await listMedia(db, id)).filter((item) => !item.private)).toEqual([]);
  });

  it('is of the photos it was published with, also when a later visit paints it', async () => {
    const { platform, db, id, draft, upload, story, awaited } = await setup();
    const childhood = { ...draft.childhood, bride: await upload('other') };
    await saveDraft(db, id, { ...draft, childhood }, 1);
    expect(awaitsPortrait(readDraft((await getInvitation(db, id))?.draft))).toBe(true);
    // Until then its photos are not cleared up, though the draft has moved on.
    await removeUnusedMedia(platform, id, [draft.childhood.bride?.key ?? '']);
    const { result } = await paintPublished(platform, id, 0);
    expect(result).toMatchObject({ status: 'ready', portrait: { source: awaited } });
    expect((await story())?.childhood).toBeDefined();
  });

  it('is not said to be ready when the live invitation has no story for it', async () => {
    const { platform, db, id, document, awaited } = await setup();
    const sections = document.sections.filter(({ type }) => type !== 'story');
    const bare = { ...document, sections };
    await publishInvitation(db, { id, slug: 'layla-and-omar', document: bare, awaited, now: 2 });
    expect((await paintPublished(platform, id, 0)).result.status).toBe('none');
    // Kept for when they write one.
    const { portrait } = readDraft((await getInvitation(db, id))?.draft).childhood;
    expect(portrait && (await getMedia(db, portrait.key))).toBeTruthy();
  });

  it('is deleted when they publish without permission, not only hidden', async () => {
    const { platform, db, id, draft, document } = await setup();
    await paintPublished(platform, id, 0);
    const key = readDraft((await getInvitation(db, id))?.draft).childhood.portrait?.key ?? '';
    await saveDraft(db, id, { ...draft, childhood: { ...draft.childhood, consent: false } }, 2);
    // Still on the live invitation: nothing goes until they publish.
    await removeUnusedMedia(platform, id, [key]);
    expect(await getMedia(db, key)).not.toBeNull();
    await publishInvitation(db, { id, slug: 'layla-and-omar', document, now: 3 });
    await removeUnusedMedia(platform, id, [key]);
    expect(await getMedia(db, key)).toBeNull();
    expect(await platform.media.get(key)).toBeNull();
    expect(readDraft((await getInvitation(db, id))?.draft).childhood.portrait).toBeUndefined();
  });

  it('comes back when a publish that began without it lands after it', async () => {
    const { platform, db, id, story, awaited, publish } = await setup();
    await paintPublished(platform, id, 0);
    await publish();
    expect((await story())?.childhood).toBeUndefined();
    expect(await joinFinishedPortrait(db, id, awaited)).toMatchObject({ source: awaited });
    expect((await story())?.childhood).toBeDefined();
    expect(paint).toHaveBeenCalledTimes(1);
  });
});

describe('writes at the same moment', () => {
  it('publishing notes the awaited portrait without undoing a newer autosave', async () => {
    const { db, id, draft, awaited, publish } = await setup();
    await saveDraft(db, id, { ...draft, story: { ...draft.story, title: 'Newer' } }, 2);
    await publish();
    const saved = readDraft((await getInvitation(db, id))?.draft);
    expect(saved.story.title).toBe('Newer');
    expect(saved.childhood.awaited).toBe(awaited);
  });

  it('an autosave that loses the race is made again and keeps the portrait', async () => {
    const { platform, db, id, draft } = await setup();
    let raced = false;
    const racing: typeof db = {
      batch: (statements) => db.batch(statements),
      prepare: (query) => {
        const statement = db.prepare(query);
        if (raced || !query.startsWith('UPDATE invitations')) return statement;
        raced = true;
        return {
          ...statement,
          bind: (...values) => {
            const bound = statement.bind(...values);
            return {
              ...bound,
              // The portrait is saved between this autosave's read and its write.
              run: async () => {
                await paintPublished(platform, id, 0);
                return bound.run();
              },
            };
          },
        };
      },
    };
    await saveDraft(racing, id, { ...draft, story: { ...draft.story, title: 'Mine' } }, 3);
    const saved = readDraft((await getInvitation(db, id))?.draft);
    expect(raced).toBe(true);
    expect(saved.story.title).toBe('Mine');
    expect(saved.childhood.portrait).toBeDefined();
  });

  it('a save after clearing up drops the photos that are gone, and says which', async () => {
    const { platform, db, id, draft, upload } = await setup();
    const [kept, gone] = [await upload('kept'), await upload('gone')];
    await removeUnusedMedia(platform, id, [gone.key]);
    expect(await saveDraft(db, id, { ...draft, gallery: [kept, gone] }, 2)).toEqual([gone.key]);
    expect(readDraft((await getInvitation(db, id))?.draft).gallery).toEqual([kept]);
    await removeUnusedMedia(platform, id, [kept.key]);
    expect(await getMedia(db, kept.key)).not.toBeNull();
  });

  it('clearing up spares photos the draft uses by now, private ones too', async () => {
    const { platform, db, id, draft } = await setup();
    const { bride, groom } = draft.childhood;
    if (!bride || !groom) throw new Error('no photos');
    const childhood = { ...draft.childhood };
    delete childhood.groom;
    await saveDraft(db, id, { ...draft, childhood }, 2);
    // Published again without waiting for a portrait: nothing else names the groom's photo.
    await publishInvitation(db, { id, slug: 'layla-and-omar', document: {}, now: 2 });
    await removeUnusedMedia(platform, id, [bride.key, groom.key]);
    expect(await getMedia(db, bride.key)).not.toBeNull();
    expect(await getMedia(db, groom.key)).toBeNull();
    expect(await platform.media.get(bride.key)).not.toBeNull();
    expect(await platform.media.get(groom.key)).toBeNull();
  });
});
