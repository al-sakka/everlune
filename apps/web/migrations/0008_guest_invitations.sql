-- Personal invitations: one signed link per guest (`/i/<slug>/<code>`), made by the couple.
CREATE TABLE guest_invitations (
  -- The last part of the link: the guest's name and a random end, e.g. `sara-k7m2x9`.
  code TEXT NOT NULL,
  invitation_id TEXT NOT NULL REFERENCES invitations (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  -- The name without case, so asking twice for the same guest finds the same invitation.
  name_key TEXT NOT NULL,
  -- Ed25519 signature (base64url) over the invitation, code, name and time (lib/server/signing.ts).
  signature TEXT NOT NULL,
  signed_at INTEGER NOT NULL,
  -- When the couple last shared or copied it from their page; null until they do.
  shared_at INTEGER,
  -- The photo that sharing previews show, and a stamp of what it was drawn from.
  card_key TEXT,
  card_stamp TEXT,
  PRIMARY KEY (invitation_id, code),
  UNIQUE (invitation_id, name_key)
);

-- The couple's handwritten signature (lib/invite/ink.ts); their names in script when missing.
ALTER TABLE invitations ADD COLUMN ink TEXT;
