import { base64url, fromBase64url, sha256 } from './crypto';
import type { SqlDatabase } from './platform/types';

/**
 * Digital signatures (Ed25519) for personal invitations. The key pair is made on first use and
 * kept in the `settings` table. What is signed ties a guest's name to one link of one invitation,
 * so a changed name, or a signature moved to another link, no longer checks out.
 */

const KEY_SETTING = 'guest-invitation-signing-key';
const ALGORITHM = 'Ed25519';

interface SignedInvitation {
  readonly invitationId: string;
  readonly code: string;
  readonly name: string;
  readonly signedAt: number;
}

interface StoredKeys {
  readonly publicKey: JsonWebKey;
  readonly privateKey: JsonWebKey;
}

/** Only what makes the key: runtimes name the algorithm differently, and some refuse the other's. */
const bare = ({ kty, crv, x, d }: JsonWebKey): JsonWebKey =>
  d === undefined ? ({ kty, crv, x } as JsonWebKey) : ({ kty, crv, x, d } as JsonWebKey);

const readKeys = async (db: SqlDatabase): Promise<StoredKeys | undefined> => {
  const row = await db
    .prepare('SELECT value FROM settings WHERE key = ?')
    .bind(KEY_SETTING)
    .first<{ value: string }>();
  return row ? (JSON.parse(row.value) as StoredKeys) : undefined;
};

const createKeys = async (db: SqlDatabase): Promise<StoredKeys> => {
  const pair = await crypto.subtle.generateKey(ALGORITHM, true, ['sign', 'verify']);
  const [publicKey, privateKey] = await Promise.all([
    crypto.subtle.exportKey('jwk', pair.publicKey),
    crypto.subtle.exportKey('jwk', pair.privateKey),
  ]);
  // Two first signatures at once: the first key stored is the one both use.
  await db
    .prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO NOTHING')
    .bind(KEY_SETTING, JSON.stringify({ publicKey, privateKey }))
    .run();
  const stored = await readKeys(db);
  if (!stored) throw new Error('The signing key was not stored');
  return stored;
};

const payload = ({ invitationId, code, name, signedAt }: SignedInvitation) =>
  new TextEncoder().encode(
    JSON.stringify(['everlune-guest-invitation', 1, invitationId, code, name, signedAt]),
  );

export const signInvitation = async (
  db: SqlDatabase,
  invitation: SignedInvitation,
): Promise<string> => {
  const { privateKey } = (await readKeys(db)) ?? (await createKeys(db));
  const key = await crypto.subtle.importKey('jwk', bare(privateKey), ALGORITHM, false, ['sign']);
  return base64url(new Uint8Array(await crypto.subtle.sign(ALGORITHM, key, payload(invitation))));
};

export const verifyInvitation = async (
  db: SqlDatabase,
  invitation: SignedInvitation,
  signature: string,
): Promise<boolean> => {
  const keys = await readKeys(db);
  if (!keys) return false;
  try {
    const key = await crypto.subtle.importKey('jwk', bare(keys.publicKey), ALGORITHM, false, [
      'verify',
    ]);
    return await crypto.subtle.verify(
      ALGORITHM,
      key,
      fromBase64url(signature),
      payload(invitation),
    );
  } catch {
    // Not even a signature (damaged text).
    return false;
  }
};

/** A short number people can compare: the same on the photo and in the invitation. */
export const signatureNumber = async (signature: string): Promise<string> => {
  const digest = (await sha256(signature)).toUpperCase();
  return `${digest.slice(0, 4)}-${digest.slice(4, 8)}`;
};
