-- Browsers where someone entered a sign-in code and asked to be remembered: until it expires, that
-- browser signs in to that account with the address alone. As with sessions, only a SHA-256 of the
-- token in its cookie is stored. Times are Unix epoch milliseconds.
CREATE TABLE remembered_devices (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX remembered_devices_user ON remembered_devices (user_id);

-- Whether whoever asked for the code also asked to be remembered.
ALTER TABLE email_codes ADD COLUMN remember INTEGER NOT NULL DEFAULT 0;
