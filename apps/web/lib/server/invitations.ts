import { type Invitation, slug as slugSchema } from '@everlune/invitation-core';
import { type Draft, readDraft } from '../editor/draft';
import { slugFromNames } from '../editor/slug';
import { randomId } from './crypto';
import type { Platform, SqlDatabase } from './platform/types';

/**
 * Invitation records: the editable draft and, once published, the validated document guests
 * see at `/i/<slug>`. Plus the photos uploaded for each.
 *
 * An invitation is created at checkout and can only be edited once it is paid for
 * (`paidAt`, set by ./payments when the payment is confirmed).
 */

export interface InvitationRecord {
  readonly id: string;
  readonly ownerId: string | null;
  readonly draft: unknown;
  readonly slug: string | null;
  readonly publishedAt: number | null;
  readonly paidAt: number | null;
  readonly updatedAt: number;
}

interface Row {
  id: string;
  owner_id: string | null;
  draft: string;
  slug: string | null;
  published_at: number | null;
  paid_at: number | null;
  updated_at: number;
}

const parse = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

const record = (row: Row): InvitationRecord => ({
  id: row.id,
  ownerId: row.owner_id,
  draft: parse(row.draft),
  slug: row.slug,
  publishedAt: row.published_at,
  paidAt: row.paid_at,
  updatedAt: row.updated_at,
});

const COLUMNS = 'id, owner_id, draft, slug, published_at, paid_at, updated_at';

/** A new, not yet paid invitation for an account. */
export const createInvitation = async (
  db: SqlDatabase,
  { draft, ownerId, now }: { draft: Draft; ownerId: string; now: number },
): Promise<string> => {
  const id = randomId(14);
  await db
    .prepare(
      `INSERT INTO invitations (id, owner_id, draft, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .bind(id, ownerId, JSON.stringify(draft), now, now)
    .run();
  return id;
};

export const getInvitation = async (db: SqlDatabase, id: string) => {
  const row = await db
    .prepare(`SELECT ${COLUMNS} FROM invitations WHERE id = ?`)
    .bind(id)
    .first<Row>();
  return row ? record(row) : null;
};

/** An account's paid invitations, most recently edited first. */
export const listInvitations = async (db: SqlDatabase, ownerId: string) => {
  const { results } = await db
    .prepare(
      `SELECT ${COLUMNS} FROM invitations WHERE owner_id = ? AND paid_at IS NOT NULL
       ORDER BY updated_at DESC`,
    )
    .bind(ownerId)
    .all<Row>();
  return results.map(record);
};

/**
 * Changes an invitation from what is stored at that moment. An autosave, a publish and a portrait
 * can all write at once: when another got there first, the change is made again to what it left,
 * so none of them undoes another. False when `change` had nothing to do.
 */
export const changeInvitation = async (
  db: SqlDatabase,
  id: string,
  change: (current: {
    readonly draft: Draft;
    readonly published: unknown;
  }) => { readonly draft: Draft; readonly published?: Invitation } | null,
  now: number,
): Promise<boolean> => {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const row = await db
      .prepare('SELECT draft, published FROM invitations WHERE id = ?')
      .bind(id)
      .first<{ draft: string; published: string | null }>();
    const next =
      row &&
      change({
        draft: readDraft(parse(row.draft)),
        published: row.published === null ? undefined : parse(row.published),
      });
    if (!row || !next) return false;
    const { meta } = await db
      .prepare(
        `UPDATE invitations SET draft = ?, published = ?, updated_at = ?
         WHERE id = ? AND draft = ? AND published IS ?`,
      )
      .bind(
        JSON.stringify(next.draft),
        next.published ? JSON.stringify(next.published) : row.published,
        now,
        id,
        row.draft,
        row.published,
      )
      .run();
    if (meta.changes > 0) return true;
  }
  throw new Error(`Invitation ${id} kept changing`);
};

/** Saves the couple's edits. The generated portrait is the server's: what is stored is kept. */
export const saveDraft = async (db: SqlDatabase, id: string, draft: Draft, now: number) => {
  await changeInvitation(
    db,
    id,
    ({ draft: { childhood: stored } }) => {
      const childhood = { ...draft.childhood };
      delete childhood.portrait;
      delete childhood.awaited;
      if (stored.portrait) childhood.portrait = stored.portrait;
      if (stored.awaited) childhood.awaited = stored.awaited;
      return { draft: { ...draft, childhood } };
    },
    now,
  );
};

/** A published invitation's id and document at a link, or undefined. */
export const findPublishedRecord = async (
  db: SqlDatabase,
  slug: string,
): Promise<{ id: string; document: unknown } | undefined> => {
  const row = await db
    .prepare('SELECT id, published FROM invitations WHERE slug = ? AND published IS NOT NULL')
    .bind(slug)
    .first<{ id: string; published: string }>();
  return row ? { id: row.id, document: parse(row.published) } : undefined;
};

/** The published document at a link, or undefined. */
export const findPublished = async (db: SqlDatabase, slug: string): Promise<unknown> => {
  const row = await db
    .prepare('SELECT published FROM invitations WHERE slug = ? AND published IS NOT NULL')
    .bind(slug)
    .first<{ published: string }>();
  return row ? parse(row.published) : undefined;
};

/** Paths that are not a couple's link (routes, brand words, or easily confused). */
const RESERVED = new Set([
  'admin',
  'api',
  'app',
  'account',
  'auth',
  'checkout',
  'create',
  'draft',
  'edit',
  'embed',
  'everlune',
  'help',
  'i',
  'invitation',
  'login',
  'media',
  'new',
  'preview',
  'samples',
  'showcase',
  'sign-in',
  'signin',
  'support',
  'test',
  'www',
]);

export type SlugProblem = 'format' | 'reserved' | 'taken';

export const checkSlug = async (
  db: SqlDatabase,
  slug: string,
  { exceptId, fixtureIds }: { exceptId?: string; fixtureIds: ReadonlySet<string> },
): Promise<SlugProblem | null> => {
  if (slug.length < 3 || slug.length > 48 || !slugSchema.safeParse(slug).success) return 'format';
  if (RESERVED.has(slug) || fixtureIds.has(slug)) return 'reserved';
  const row = await db
    .prepare('SELECT id FROM invitations WHERE slug = ?')
    .bind(slug)
    .first<{ id: string }>();
  return row && row.id !== exceptId ? 'taken' : null;
};

/** A readable, available link from the couple's names (`layla-and-omar`, then `-2`, …). */
export const suggestSlug = async (
  db: SqlDatabase,
  names: readonly string[],
  options: { exceptId?: string; fixtureIds: ReadonlySet<string> },
): Promise<string> => {
  const base = slugFromNames(names);
  for (let n = 1; n < 50; n += 1) {
    const candidate = n === 1 ? base : `${base}-${n}`;
    if ((await checkSlug(db, candidate, options)) === null) return candidate;
  }
  return `${base}-${randomId(5)}`;
};

/**
 * Publishes a document. `awaited` names the childhood photos (portraitSource) it still waits for
 * a portrait of; it is noted in the draft by the same write, whatever else the draft holds by now.
 */
export const publishInvitation = async (
  db: SqlDatabase,
  {
    id,
    slug,
    document,
    awaited,
    now,
  }: { id: string; slug: string; document: unknown; awaited?: string | undefined; now: number },
) => {
  await db
    .prepare(
      `UPDATE invitations SET slug = ?, published = ?, published_at = COALESCE(published_at, ?),
       updated_at = ?, draft = ${
         awaited === undefined
           ? "json_remove(draft, '$.childhood.awaited')"
           : "json_set(draft, '$.childhood.awaited', ?)"
       } WHERE id = ?`,
    )
    .bind(slug, JSON.stringify(document), now, now, ...(awaited === undefined ? [] : [awaited]), id)
    .run();
};

// ------------------------------------------------------------------------------- media

export interface MediaRecord {
  readonly key: string;
  readonly invitationId: string;
  readonly contentType: string;
  readonly width: number;
  readonly height: number;
  readonly private: boolean;
}

interface MediaRow {
  key: string;
  invitation_id: string;
  content_type: string;
  width: number;
  height: number;
  private: number;
}

const media = (row: MediaRow): MediaRecord => ({
  key: row.key,
  invitationId: row.invitation_id,
  contentType: row.content_type,
  width: row.width,
  height: row.height,
  private: row.private === 1,
});

export const addMedia = async (
  db: SqlDatabase,
  item: MediaRecord & { bytes: number; now: number },
) => {
  await db
    .prepare(
      `INSERT INTO media (key, invitation_id, content_type, bytes, width, height, private, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      item.key,
      item.invitationId,
      item.contentType,
      item.bytes,
      item.width,
      item.height,
      item.private ? 1 : 0,
      item.now,
    )
    .run();
};

export const getMedia = async (db: SqlDatabase, key: string) => {
  const row = await db
    .prepare(
      'SELECT key, invitation_id, content_type, width, height, private FROM media WHERE key = ?',
    )
    .bind(key)
    .first<MediaRow>();
  return row ? media(row) : null;
};

export const listMedia = async (db: SqlDatabase, invitationId: string) => {
  const { results } = await db
    .prepare(
      'SELECT key, invitation_id, content_type, width, height, private FROM media WHERE invitation_id = ?',
    )
    .bind(invitationId)
    .all<MediaRow>();
  return results.map(media);
};

export const removeMedia = async (db: SqlDatabase, keys: readonly string[]) => {
  for (const key of keys) await db.prepare('DELETE FROM media WHERE key = ?').bind(key).run();
};

/**
 * Deletes photos a publish no longer needs, except any that the draft (private childhood photos
 * included) or the published invitation refers to by now.
 */
export const removeUnusedMedia = async (
  { db, media: bucket }: Pick<Platform, 'db' | 'media'>,
  id: string,
  keys: readonly string[],
) => {
  if (keys.length === 0) return;
  const row = await db
    .prepare('SELECT draft, published FROM invitations WHERE id = ?')
    .bind(id)
    .first<{ draft: string; published: string | null }>();
  if (!row) return;
  // Keys are random, so finding one anywhere in the text means it is in use.
  const used = row.draft + (row.published ?? '');
  const gone = keys.filter((key) => !used.includes(key));
  if (gone.length === 0) return;
  await bucket.delete(gone);
  await removeMedia(db, gone);
};
