-- Everlune payments: Google sign-in replaces emailed codes, and an invitation can only be edited
-- once it is paid for. Times are Unix epoch milliseconds.

-- Sign-in providers linked to an account (Google today). `subject` is the provider's stable
-- user id (the ID token's `sub`), never the email, which can change.
CREATE TABLE oauth_accounts (
  provider TEXT NOT NULL,
  subject TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (provider, subject)
);
CREATE INDEX oauth_accounts_user ON oauth_accounts (user_id);

-- The name from the sign-in provider, used for the payment's billing details.
ALTER TABLE users ADD COLUMN name TEXT;

-- Emailed sign-in codes are gone.
DROP TABLE login_codes;

-- An invitation is created at checkout and unlocked (`paid_at`) when its payment is confirmed.
-- Invitations made before payments existed already belong to an account: keep them open.
ALTER TABLE invitations ADD COLUMN paid_at INTEGER;
UPDATE invitations SET paid_at = created_at WHERE owner_id IS NOT NULL;

-- One row per checkout attempt. The amount and currency are fixed on our side when the order is
-- created, and a payment only counts when the provider confirms exactly that amount.
CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  invitation_id TEXT NOT NULL REFERENCES invitations (id) ON DELETE CASCADE,
  amount INTEGER NOT NULL,
  currency TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'paid', 'refunded')),
  provider TEXT NOT NULL,
  -- The provider's payment intention, its client secret (valid for an hour, only good for paying
  -- this order) and its order id, which the provider's notifications refer to.
  intention_id TEXT,
  client_secret TEXT,
  provider_order_id TEXT UNIQUE,
  transaction_id TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  paid_at INTEGER
);
CREATE INDEX orders_user ON orders (user_id, created_at);
CREATE INDEX orders_invitation ON orders (invitation_id);
