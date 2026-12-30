-- How many more orders may use a referral code: one fewer with each paid (or free) order, and at 0
-- the code no longer works. NULL is no limit, as for every code so far.
ALTER TABLE referral_codes ADD COLUMN uses_left INTEGER CHECK (uses_left >= 0);
