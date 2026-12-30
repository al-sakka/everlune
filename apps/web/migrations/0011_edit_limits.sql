-- Editing now has limits: names lock 7 days after publishing, and everything after the wedding day
-- (lib/editor/edit-rules.ts). Invitations paid for before this keep what they were sold: edits
-- without limits.
ALTER TABLE invitations ADD COLUMN unlimited_edits INTEGER NOT NULL DEFAULT 0;
UPDATE invitations SET unlimited_edits = 1 WHERE paid_at IS NOT NULL;
