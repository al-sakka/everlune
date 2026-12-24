-- Referral codes: a discount at checkout, credited to whoever shared the code (a wedding planner,
-- venue, photographer…). Managed with `pnpm referrals` (scripts/referrals.mjs).

CREATE TABLE referral_codes (
  -- Stored in capitals; customers may type it in any case.
  code TEXT PRIMARY KEY CHECK (code = upper(code) AND length(code) BETWEEN 3 AND 32),
  discount_percent INTEGER NOT NULL CHECK (discount_percent BETWEEN 1 AND 100),
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  created_at INTEGER NOT NULL
);

-- The code an order used and the discount it gave at the time (kept even if the code is later
-- removed). `amount` is what the customer pays after the discount.
ALTER TABLE orders ADD COLUMN referral_code TEXT;
ALTER TABLE orders ADD COLUMN discount_percent INTEGER NOT NULL DEFAULT 0;
CREATE INDEX orders_referral ON orders (referral_code);
