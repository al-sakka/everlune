-- Where customers come from: the source kept on each order, and daily counts of the steps before
-- it. Counts only, nothing about a person. Read with `pnpm stats` (scripts/stats.mjs).

ALTER TABLE orders ADD COLUMN source TEXT;

CREATE TABLE funnel (
  day TEXT NOT NULL,
  source TEXT NOT NULL,
  step TEXT NOT NULL CHECK (step IN ('visit', 'example', 'create', 'checkout')),
  count INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (day, source, step)
) WITHOUT ROWID;

-- The discount for guests who follow the link at the end of an invitation (GUEST_OFFER in
-- lib/pricing.ts).
INSERT OR IGNORE INTO referral_codes (code, discount_percent, name, created_at)
VALUES ('GUEST10', 10, 'Invitation guests', 1798243200000);
