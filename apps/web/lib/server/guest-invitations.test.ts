import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { emptyDraft } from '../editor/draft';
import { cleanGuestName } from '../invite/guest-name';
import { inkBounds, inkPaths } from '../invite/ink';
import { signInWithEmail } from './auth';
import { randomId } from './crypto';
import {
  createGuestInvitation,
  deleteGuestInvitation,
  findGuestInvitation,
  getInk,
  listGuestInvitations,
  markShared,
  parseInk,
  saveCard,
  saveInk,
} from './guest-invitations';
import { createInvitation, publishInvitation } from './invitations';
import { createLocalPlatform } from './platform/local';

const setUp = async () => {
  const platform = createLocalPlatform({
    dataDir: join(tmpdir(), `everlune-test-${randomId(8)}`),
    migrationsDir: join(import.meta.dirname, '../../migrations'),
    inMemory: true,
  });
  const { db } = platform;
  const user = await signInWithEmail(db, 'layla@example.com', 0);
  const invitation = async (slug: string) => {
    const id = await createInvitation(db, { draft: emptyDraft(), ownerId: user.id, now: 0 });
    await publishInvitation(db, { id, slug, document: { id: slug }, now: 0 });
    return id;
  };
  return { platform, db, invitation, id: await invitation('layla-and-omar') };
};

const signed = async (
  platform: Awaited<ReturnType<typeof setUp>>['platform'],
  invitationId: string,
  name: string,
  now = 1,
) => {
  const created = await createGuestInvitation(platform, { invitationId, name, now });
  if (!created) throw new Error('Not created');
  return created;
};

describe('personal invitations', () => {
  it('signs a link for one guest, readable and found only at its own invitation', async () => {
    const { platform, db, id, invitation } = await setUp();
    await invitation('other-couple');
    const { guest, existed } = await signed(platform, id, 'Sara Ahmed');
    expect(existed).toBe(false);
    expect(guest.code).toMatch(/^sara-ahmed-[a-z0-9]{6}$/);
    expect(guest.number).toMatch(/^[0-9A-F]{4}-[0-9A-F]{4}$/);
    expect(await findGuestInvitation(db, 'layla-and-omar', guest.code)).toMatchObject({
      name: 'Sara Ahmed',
      number: guest.number,
      cardKey: null,
    });
    expect(await findGuestInvitation(db, 'other-couple', guest.code)).toBeUndefined();
    expect(await findGuestInvitation(db, 'layla-and-omar', 'sara-ahmed-aaaaaa')).toBeUndefined();
  });

  it('gives a name without Latin letters a link too', async () => {
    const { platform, id } = await setUp();
    expect((await signed(platform, id, 'سارة أحمد')).guest.code).toMatch(/^guest-[a-z0-9]{6}$/);
  });

  it('returns the same invitation for the same name, even asked twice at once', async () => {
    const { platform, db, id } = await setUp();
    const [a, b] = await Promise.all([signed(platform, id, 'Sara'), signed(platform, id, 'SARA')]);
    expect(a.guest.code).toBe(b.guest.code);
    expect(await signed(platform, id, 'sara', 9)).toMatchObject({ existed: true, guest: a.guest });
    expect(await listGuestInvitations(db, id)).toHaveLength(1);
  });

  it('refuses an invitation whose name, time or link was changed after signing', async () => {
    const { platform, db, id } = await setUp();
    const sara = (await signed(platform, id, 'Sara')).guest;
    const omar = (await signed(platform, id, 'Omar')).guest;
    const find = (code: string) => findGuestInvitation(db, 'layla-and-omar', code);
    const set = (column: string, value: string | number, code: string) =>
      db
        .prepare(`UPDATE guest_invitations SET ${column} = ? WHERE code = ?`)
        .bind(value, code)
        .run();

    await set('name', 'Mona', sara.code);
    expect(await find(sara.code)).toBeUndefined();
    await set('name', 'Sara', sara.code);
    expect(await find(sara.code)).toBeDefined();
    await set('signed_at', 5, sara.code);
    expect(await find(sara.code)).toBeUndefined();
    await set('signature', 'not a signature', omar.code);
    expect(await find(omar.code)).toBeUndefined();
  });

  it('keeps one photo for each guest, and removes it with the invitation', async () => {
    const { platform, db, id } = await setUp();
    const { code } = (await signed(platform, id, 'Sara')).guest;
    const card = { invitationId: id, code, bytes: new Uint8Array([1]) };
    const key = async () => (await findGuestInvitation(db, 'layla-and-omar', code))?.cardKey ?? '';
    expect(await saveCard(platform, { ...card, stamp: 'a' })).toBe(true);
    const first = await key();
    expect(await saveCard(platform, { ...card, stamp: 'b' })).toBe(true);
    const second = await key();
    expect(await platform.media.get(first)).toBeNull();
    expect(await platform.media.get(second)).not.toBeNull();
    expect(await listGuestInvitations(db, id)).toMatchObject([{ cardStamp: 'b' }]);

    expect(await deleteGuestInvitation(platform, 'another', code)).toBe(false);
    expect(await deleteGuestInvitation(platform, id, code)).toBe(true);
    expect(await platform.media.get(second)).toBeNull();
    expect(await saveCard(platform, { ...card, stamp: 'c' })).toBe(false);
  });

  it('replaces an invitation with a wrong name, letter case included', async () => {
    const { platform, db, id } = await setUp();
    const wrong = (await signed(platform, id, 'sara')).guest;
    const card = { invitationId: id, stamp: 'a', bytes: new Uint8Array([1]) };
    await saveCard(platform, { ...card, code: wrong.code });
    const photo = (await findGuestInvitation(db, 'layla-and-omar', wrong.code))?.cardKey ?? '';
    const replace = (name: string, replaces: string) =>
      createGuestInvitation(platform, { invitationId: id, name, now: 2, replaces });
    const right = await replace('Sara', wrong.code);
    expect(right).toMatchObject({ existed: false, guest: { name: 'Sara' } });
    expect(await findGuestInvitation(db, 'layla-and-omar', wrong.code)).toBeUndefined();
    expect(await platform.media.get(photo)).toBeNull();
    const other = await replace('Mona', right?.guest.code ?? '');
    expect(other).toMatchObject({ existed: false, guest: { name: 'Mona' } });
    expect(await listGuestInvitations(db, id)).toHaveLength(1);
    await replace('Sara', other?.guest.code ?? '');

    // The right name was there all along: that one stays, and the wrong one goes.
    const typo = (await signed(platform, id, 'Sarra')).guest;
    expect(await replace('Sara', typo.code)).toMatchObject({
      existed: true,
      guest: { name: 'Sara' },
    });
    expect(await listGuestInvitations(db, id)).toHaveLength(1);
  });

  it('remembers when an invitation was shared', async () => {
    const { platform, db, id } = await setUp();
    const { code, sharedAt } = (await signed(platform, id, 'Sara')).guest;
    expect(sharedAt).toBeNull();
    await markShared(db, { invitationId: id, code, now: 7 });
    expect(await listGuestInvitations(db, id)).toMatchObject([{ sharedAt: 7 }]);
  });

  it('cleans names: no control or direction characters, and none too long to greet', () => {
    expect(cleanGuestName('  Sara \n  Ahmed\u202e ')).toBe('Sara Ahmed');
    expect(cleanGuestName('Sara\tHaddad')).toBe('Sara Haddad');
    // Persian spelling and joined emoji need their joiners.
    expect(cleanGuestName('علی\u200cرضا 👨\u200d👩\u200d👧')).toBe(
      'علی\u200cرضا 👨\u200d👩\u200d👧',
    );
    expect(cleanGuestName('\u200b ')).toBe('');
    expect(cleanGuestName('\u200c\u200d')).toBe('');
    expect(cleanGuestName('a'.repeat(41))).toBe('');
  });
});

describe('handwritten signatures', () => {
  it('are saved and read back, and only as pen strokes inside the box', async () => {
    const { db, id } = await setUp();
    const ink = [[10, 20, 60, 200, 100, 40]];
    expect(await getInk(db, id)).toBeNull();
    await saveInk(db, id, ink);
    expect(await getInk(db, id)).toEqual(ink);
    await saveInk(db, id, null);
    expect(await getInk(db, id)).toBeNull();

    for (const bad of [[], [[1, 2]], [[1, 2, 3, 4]], [[-1, 2, 3]], [[1, 2, 1001]], 'M0 0', null]) {
      expect(parseInk(bad)).toBeNull();
    }
    expect(parseInk([Array.from({ length: 6003 }, () => 1)])).toBeNull();
  });

  it('become smooth paths, one for each pen width', () => {
    expect(inkPaths([[10, 10, 60]])).toEqual([{ width: 8.4, d: 'M10 10l.01 0' }]);
    expect(inkPaths([[0, 0, 60, 10, 0, 60, 20, 0, 60]])).toEqual([
      { width: 6, d: 'M0 0Q10 0 15 0L20 0' },
    ]);
    // A change of width carries on from where the pen was.
    expect(inkPaths([[0, 0, 60, 10, 0, 60, 20, 0, 36]])).toEqual([
      { width: 6, d: 'M0 0Q10 0 15 0' },
      { width: 3.6, d: 'M15 0L20 0' },
    ]);
    expect(inkBounds([[10, 20, 60, 110, 70, 60]])).toEqual({ x: 4, y: 14, width: 112, height: 62 });
  });
});
