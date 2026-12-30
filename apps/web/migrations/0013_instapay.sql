-- InstaPay transfers customers say they sent, for the owner to check against the bank account and
-- approve (lib/server/instapay.ts). One per order; sending it again after "not received" reopens it.
CREATE TABLE instapay_claims (
  order_id TEXT PRIMARY KEY REFERENCES orders (id) ON DELETE CASCADE,
  -- The name on the account the money comes from.
  sender TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('waiting', 'approved', 'declined', 'withdrawn')),
  claimed_at INTEGER NOT NULL,
  decided_at INTEGER
);
CREATE INDEX instapay_claims_status ON instapay_claims (status, claimed_at);
