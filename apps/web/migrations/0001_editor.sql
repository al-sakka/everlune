-- Everlune editor: accounts, drafts, published invitations and their media.
-- Cloudflare D1 (SQLite) migration; also applied by the local stand-in
-- (apps/web/lib/server/platform/local.ts). Times are Unix epoch milliseconds.

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL
);

-- Only a SHA-256 of each session token is stored: a database leak does not leak sessions.
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions (user_id);

-- One pending sign-in code per address, stored as an HMAC.
CREATE TABLE login_codes (
  email TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

-- An invitation is a draft (always) and, once published, a validated document at its slug.
-- Before sign-in a draft belongs to whoever holds its editor key (a cookie, stored hashed);
-- signing in claims it for the account and retires the key.
CREATE TABLE invitations (
  id TEXT PRIMARY KEY,
  owner_id TEXT REFERENCES users (id) ON DELETE CASCADE,
  editor_key_hash TEXT,
  draft TEXT NOT NULL,
  slug TEXT UNIQUE,
  published TEXT,
  published_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX invitations_owner ON invitations (owner_id);

-- Uploaded photos (bytes live in R2 under `key`). Private media, such as the childhood photos
-- the AI portrait is made from, is only ever served to the invitation's editor.
CREATE TABLE media (
  key TEXT PRIMARY KEY,
  invitation_id TEXT NOT NULL REFERENCES invitations (id) ON DELETE CASCADE,
  content_type TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  private INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX media_invitation ON media (invitation_id);

-- Fixed-window counters for rate limits (sign-in codes, new drafts, uploads).
CREATE TABLE rate_limits (
  key TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL
);

-- Server-generated secrets when none is configured (local development).
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
