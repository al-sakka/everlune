import { slug as slugSchema } from '@everlune/invitation-core';
import type { Draft } from '../editor/draft';
import { randomId } from './crypto';
import type { SqlDatabase } from './platform/types';

/**
 * Invitation records: the editable draft and, once published, the validated document guests
 * see at `/i/<slug>`. Plus the photos uploaded for each.
 */

export interface InvitationRecord {
  readonly id: string;
  readonly ownerId: string | null;
  readonly editorKeyHash: string | null;
  readonly draft: unknown;
  readonly slug: string | null;
  readonly publishedAt: number | null;
  readonly updatedAt: number;
}

interface Row {
  id: string;
  owner_id: string | null;
  editor_key_hash: string | null;
  draft: string;
  slug: string | null;
  published_at: number | null;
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
  editorKeyHash: row.editor_key_hash,
  draft: parse(row.draft),
  slug: row.slug,
  publishedAt: row.published_at,
  updatedAt: row.updated_at,
});

const COLUMNS = 'id, owner_id, editor_key_hash, draft, slug, published_at, updated_at';

export const createInvitation = async (
  db: SqlDatabase,
  {
    draft,
    ownerId,
    editorKeyHash,
    now,
  }: {
    draft: Draft;
    ownerId: string | null;
    editorKeyHash: string | null;
    now: number;
  },
): Promise<string> => {
  const id = randomId(14);
  await db
    .prepare(
      `INSERT INTO invitations (id, owner_id, editor_key_hash, draft, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .bind(id, ownerId, editorKeyHash, JSON.stringify(draft), now, now)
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

export const listInvitations = async (db: SqlDatabase, ownerId: string) => {
  const { results } = await db
    .prepare(`SELECT ${COLUMNS} FROM invitations WHERE owner_id = ? ORDER BY updated_at DESC`)
    .bind(ownerId)
    .all<Row>();
  return results.map(record);
};

export const saveDraft = async (db: SqlDatabase, id: string, draft: Draft, now: number) => {
  await db
    .prepare('UPDATE invitations SET draft = ?, updated_at = ? WHERE id = ?')
    .bind(JSON.stringify(draft), now, id)
    .run();
};

/** Gives an anonymous draft to an account and retires its editor key. */
export const claimInvitation = async (db: SqlDatabase, id: string, ownerId: string) => {
  await db
    .prepare(
      'UPDATE invitations SET owner_id = ?, editor_key_hash = NULL WHERE id = ? AND owner_id IS NULL',
    )
    .bind(ownerId, id)
    .run();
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
  const words = names
    .map((name) =>
      name
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, ''),
    )
    .filter(Boolean);
  const base = (words.length > 0 ? words.join('-and-') : 'our-wedding')
    .slice(0, 40)
    .replace(/-+$/, '');
  for (let n = 1; n < 50; n += 1) {
    const candidate = n === 1 ? base : `${base}-${n}`;
    if ((await checkSlug(db, candidate, options)) === null) return candidate;
  }
  return `${base}-${randomId(5)}`;
};

export const publishInvitation = async (
  db: SqlDatabase,
  { id, slug, document, now }: { id: string; slug: string; document: unknown; now: number },
) => {
  await db
    .prepare(
      `UPDATE invitations SET slug = ?, published = ?, published_at = COALESCE(published_at, ?),
       updated_at = ? WHERE id = ?`,
    )
    .bind(slug, JSON.stringify(document), now, now, id)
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
