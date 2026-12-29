/**
 * Small Web Crypto helpers (available in Node and Cloudflare Workers alike).
 */

const encoder = new TextEncoder();

const hex = (buffer: ArrayBuffer): string =>
  Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');

export const base64url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

export const fromBase64url = (text: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (char) => char.charCodeAt(0));

/** A random secret (session tokens, OAuth state and PKCE verifiers): 32 bytes, URL-safe. */
export const randomToken = (): string => base64url(crypto.getRandomValues(new Uint8Array(32)));

/** A random lowercase id, `length` characters of [a-z0-9] (unbiased). */
export const randomId = (length = 16): string => {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let id = '';
  while (id.length < length) {
    for (const byte of crypto.getRandomValues(new Uint8Array(length * 2))) {
      // 252 = 7 × 36: discard the tail so every character is equally likely.
      if (byte < 252 && id.length < length) id += alphabet.charAt(byte % 36);
    }
  }
  return id;
};

/** A random code of `length` digits (unbiased). */
export const randomDigits = (length: number): string => {
  let digits = '';
  while (digits.length < length) {
    for (const byte of crypto.getRandomValues(new Uint8Array(length * 2))) {
      // 250 = 25 × 10: discard the tail so every digit is equally likely.
      if (byte < 250 && digits.length < length) digits += String(byte % 10);
    }
  }
  return digits;
};

export const sha256 = async (value: string): Promise<string> =>
  hex(await crypto.subtle.digest('SHA-256', encoder.encode(value)));

/** PKCE's S256 code challenge (RFC 7636): base64url(SHA-256(verifier)). */
export const pkceChallenge = async (verifier: string): Promise<string> =>
  base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(verifier))));

/** HMAC-SHA512 as lowercase hex (Paymob signs its payment notifications this way). */
export const hmacSha512 = async (secret: string, value: string): Promise<string> => {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-512' },
    false,
    ['sign'],
  );
  return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(value)));
};

/** Compares two strings in time independent of where they differ. */
export const safeEqual = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i += 1) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
};
