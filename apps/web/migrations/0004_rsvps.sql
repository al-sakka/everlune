-- Guests' replies to an invitation's built-in RSVP form: one row per guest (a reply sent again
-- from the same phone updates its row). Only the couple who owns the invitation can read them.

CREATE TABLE rsvps (
  id TEXT PRIMARY KEY,
  invitation_id TEXT NOT NULL REFERENCES invitations (id) ON DELETE CASCADE,
  -- SHA-256 of the token the guest's browser keeps to change its reply (the token itself is
  -- never stored).
  token_hash TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  attending INTEGER NOT NULL CHECK (attending IN (0, 1)),
  -- People coming, the guest included: 0 when declining.
  guests INTEGER NOT NULL CHECK (guests BETWEEN 0 AND 20),
  phone TEXT,
  note TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX rsvps_invitation ON rsvps (invitation_id, updated_at);
