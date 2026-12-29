import type { RenderContext } from '@everlune/invitation-core';
import { FONT_CATALOG, translate } from '@everlune/invitation-core';
import { z } from 'zod';
import { slugify } from '../editor/slug';
import {
  CARD_VERSION,
  type CardDetails,
  type CardFont,
  type CardSource,
  type GuestInvitation,
  type SignedGuest,
} from '../invite/card';
import { coupleNames } from '../invite/couple-names';
import { type Ink, INK_BOX, INK_LIMITS } from '../invite/ink';
import { TEMPLATE_IDS } from '../showcase-templates';
import { randomId, sha256 } from './crypto';
import type { Platform, SqlDatabase } from './platform/types';
import { signatureNumber, signInvitation, verifyInvitation } from './signing';

/**
 * Personal invitations (migrations/0008_guest_invitations.sql): the couple names a guest, and
 * gets a signed link of their own to the same invitation, with a photo that carries their name.
 */

/** More than any wedding needs, and well inside the photo store's free allowance. */
const MAX_PER_INVITATION = 600;

interface Row {
  code: string;
  invitation_id: string;
  name: string;
  signature: string;
  signed_at: number;
  shared_at: number | null;
  card_key: string | null;
  card_stamp: string | null;
}

const COLUMNS = 'code, invitation_id, name, signature, signed_at, shared_at, card_key, card_stamp';

const view = async (row: Row): Promise<GuestInvitation> => ({
  code: row.code,
  name: row.name,
  signedAt: row.signed_at,
  sharedAt: row.shared_at,
  number: await signatureNumber(row.signature),
  cardStamp: row.card_stamp,
});

export const listGuestInvitations = async (db: SqlDatabase, invitationId: string) => {
  const { results } = await db
    .prepare(
      `SELECT ${COLUMNS} FROM guest_invitations WHERE invitation_id = ?
       ORDER BY signed_at DESC, code`,
    )
    .bind(invitationId)
    .all<Row>();
  return Promise.all(results.map(view));
};

/**
 * Signs an invitation for a guest (`name` already cleaned: lib/invite/guest-name.ts). The same
 * name again returns the invitation that is there. `replaces` is one with a wrong name, which goes
 * once the new one is there. Null when the invitation has too many.
 */
export const createGuestInvitation = async (
  { db, media }: Platform,
  {
    invitationId,
    name,
    now,
    replaces,
  }: { invitationId: string; name: string; now: number; replaces?: string | undefined },
): Promise<{ readonly guest: GuestInvitation; readonly existed: boolean } | null> => {
  const nameKey = name.toLowerCase();
  const find = () =>
    db
      .prepare(`SELECT ${COLUMNS} FROM guest_invitations WHERE invitation_id = ? AND name_key = ?`)
      .bind(invitationId, nameKey)
      .first<Row>();
  const existing = await find();
  // Another guest already has the right name: only the wrong one has to go.
  if (existing && existing.code !== replaces) {
    if (replaces) await deleteGuestInvitation({ db, media }, invitationId, replaces);
    return { guest: await view(existing), existed: true };
  }
  if (existing?.name === name) return { guest: await view(existing), existed: true };

  const readable = slugify(name).slice(0, 24).replace(/-+$/, '') || 'guest';
  const code = `${readable}-${randomId(6)}`;
  const signature = await signInvitation(db, { invitationId, code, name, signedAt: now });
  // The same name in other letters (sara, Sara): the wrong one has to make room first.
  if (existing) await deleteGuestInvitation({ db, media }, invitationId, existing.code);
  await db
    .prepare(
      `INSERT INTO guest_invitations (code, invitation_id, name, name_key, signature, signed_at)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6
       WHERE (SELECT COUNT(*) FROM guest_invitations WHERE invitation_id = ?2 AND code <> ?8) < ?7
       ON CONFLICT DO NOTHING`,
    )
    .bind(code, invitationId, name, nameKey, signature, now, MAX_PER_INVITATION, replaces ?? '')
    .run();
  const row = await find();
  // Nothing written and nothing there: the invitation is full.
  if (!row) return null;
  if (replaces && !existing) await deleteGuestInvitation({ db, media }, invitationId, replaces);
  return { guest: await view(row), existed: row.code !== code };
};

/** Notes that the couple has shared a guest's invitation. */
export const markShared = async (
  db: SqlDatabase,
  { invitationId, code, now }: { invitationId: string; code: string; now: number },
): Promise<void> => {
  await db
    .prepare('UPDATE guest_invitations SET shared_at = ? WHERE invitation_id = ? AND code = ?')
    .bind(now, invitationId, code)
    .run();
};

/** A guest's invitation at a published link, with its signature checked; undefined otherwise. */
export const findGuestInvitation = async (
  db: SqlDatabase,
  slug: string,
  code: string,
): Promise<(SignedGuest & { readonly cardKey: string | null }) | undefined> => {
  if (!/^[a-z0-9-]{8,40}$/.test(code)) return undefined;
  const row = await db
    .prepare(
      `SELECT ${COLUMNS.split(', ')
        .map((column) => `g.${column}`)
        .join(', ')}, i.ink
       FROM guest_invitations g JOIN invitations i ON i.id = g.invitation_id
       WHERE i.slug = ? AND i.published IS NOT NULL AND g.code = ?`,
    )
    .bind(slug, code)
    .first<Row & { ink: string | null }>();
  if (!row) return undefined;
  const signed = {
    invitationId: row.invitation_id,
    code: row.code,
    name: row.name,
    signedAt: row.signed_at,
  };
  if (!(await verifyInvitation(db, signed, row.signature))) {
    console.error('[everlune] a guest invitation has a bad signature', { slug, code });
    return undefined;
  }
  return { ...(await view(row)), cardKey: row.card_key, ink: readInk(row.ink) };
};

export const deleteGuestInvitation = async (
  { db, media }: Platform,
  invitationId: string,
  code: string,
): Promise<boolean> => {
  const row = await db
    .prepare(
      'DELETE FROM guest_invitations WHERE invitation_id = ? AND code = ? RETURNING card_key',
    )
    .bind(invitationId, code)
    .first<{ card_key: string | null }>();
  if (row?.card_key) await media.delete(row.card_key);
  return row !== null;
};

/** Keeps a guest's photo for sharing previews, in place of the one before. */
export const saveCard = async (
  { db, media }: Platform,
  {
    invitationId,
    code,
    stamp,
    bytes,
  }: { invitationId: string; code: string; stamp: string; bytes: Uint8Array },
): Promise<boolean> => {
  const before = await db
    .prepare('SELECT card_key FROM guest_invitations WHERE invitation_id = ? AND code = ?')
    .bind(invitationId, code)
    .first<{ card_key: string | null }>();
  if (!before) return false;
  const key = `cards/${invitationId}/${randomId(20)}.jpg`;
  await media.put(key, bytes, { httpMetadata: { contentType: 'image/jpeg' } });
  const { meta } = await db
    .prepare(
      `UPDATE guest_invitations SET card_key = ?, card_stamp = ?
       WHERE invitation_id = ? AND code = ? AND card_key IS ?`,
    )
    .bind(key, stamp, invitationId, code, before.card_key)
    .run();
  // Removed, or another tab saved first: this photo has no place.
  const unused = meta.changes > 0 ? before.card_key : key;
  if (unused) await media.delete(unused);
  return meta.changes > 0;
};

// ------------------------------------------------------------------------------- signature

const inkSchema = z
  .array(
    z
      .array(z.int().min(0).max(INK_BOX.width))
      .min(3)
      .max(INK_LIMITS.points * 3),
  )
  .min(1)
  .max(INK_LIMITS.strokes)
  .refine(
    (strokes) =>
      strokes.every((stroke) => stroke.length % 3 === 0) &&
      strokes.flat().length <= INK_LIMITS.points * 3,
  );

/** A signature from untrusted input; null when it is not one. */
export const parseInk = (value: unknown): Ink | null => inkSchema.safeParse(value).data ?? null;

const readInk = (text: string | null): Ink | null => {
  if (!text) return null;
  try {
    return parseInk(JSON.parse(text));
  } catch {
    return null;
  }
};

export const getInk = async (db: SqlDatabase, invitationId: string): Promise<Ink | null> => {
  const row = await db
    .prepare('SELECT ink FROM invitations WHERE id = ?')
    .bind(invitationId)
    .first<{ ink: string | null }>();
  return readInk(row?.ink ?? null);
};

export const saveInk = async (db: SqlDatabase, invitationId: string, ink: Ink | null) => {
  await db
    .prepare('UPDATE invitations SET ink = ? WHERE id = ?')
    .bind(ink && JSON.stringify(ink), invitationId)
    .run();
};

// ------------------------------------------------------------------------------- the photo

const cardFont = (pair: { latin: string; arabic: string }): CardFont => {
  const catalog: Readonly<Record<string, { cssVariable: string; fallback: string }>> = FONT_CATALOG;
  const fonts = [catalog[pair.latin], catalog[pair.arabic]].filter((font) => font !== undefined);
  return {
    variables: fonts.map((font) => font.cssVariable),
    fallback: fonts[0]?.fallback ?? 'serif',
  };
};

const firstLetter = (name: string) => Array.from(name.trim())[0]?.toLocaleUpperCase() ?? '';

/** The invitation in short, for drawing guests' photos in the browser. */
const cardDetails = (context: RenderContext): CardDetails => {
  const template = TEMPLATE_IDS.find((id) => id === context.template.id);
  if (!template) throw new Error(`No photo for template "${context.template.id}"`);
  const { partner1, partner2 } = context.couple;
  const { event } = context;
  const { colors, typography } = context.theme.tokens;
  const hero = context.sections.find((section) => section.type === 'hero');
  const image = hero?.type === 'hero' ? hero.image : undefined;
  const [x = 50, y = 50] = (image?.objectPosition ?? '').split(' ').map((part) => parseFloat(part));
  return {
    template,
    couple: coupleNames(context),
    initials: [firstLetter(partner1.name), firstLetter(partner2.name)],
    invite: translate(context.messages, 'template.hero.invite'),
    date: event.dateLong,
    time: event.startTimeLabel,
    venue: event.venue.name,
    address: event.venue.address,
    ...(image ? { photo: { src: image.src, x, y } } : {}),
    colors: {
      background: colors.background,
      surface: colors.surface,
      text: colors.text,
      muted: colors.textMuted,
      primary: colors.primary,
      accent: colors.accent,
      border: colors.border,
    },
    fonts: {
      heading: cardFont(typography.heading),
      body: cardFont(typography.body),
      accent: cardFont(typography.accent),
    },
  };
};

/** What guests' photos are drawn from now. When its stamp changes, they are drawn again. */
export const cardSource = async (context: RenderContext, ink: Ink | null): Promise<CardSource> => {
  const details = cardDetails(context);
  const stamp = (await sha256(JSON.stringify([CARD_VERSION, details, ink]))).slice(0, 16);
  return { details, ink, stamp };
};
