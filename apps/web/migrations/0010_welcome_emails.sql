-- Addresses that were sent the welcome email, which goes out once in a lifetime. Only a SHA-256 of
-- the address, and no link to the account, so it still holds after an account is deleted. Times are
-- Unix epoch milliseconds.
CREATE TABLE welcome_emails (
  email_hash TEXT PRIMARY KEY,
  sent_at INTEGER NOT NULL
);
