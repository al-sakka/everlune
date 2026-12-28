-- Signing in with a code sent by email. A row belongs to the browser that asked for the code: its
-- key is the SHA-256 of a random token in that browser's cookie, and the code is hashed together
-- with the token, so a database leak gives away neither. Times are Unix epoch milliseconds.
CREATE TABLE email_codes (
  attempt_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  -- Wrong answers so far: a code stops working after a few.
  tries INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL
);
