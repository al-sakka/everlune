-- Gift ideas written when an invitation is published, so guests never wait for the AI. One list
-- for each answer a guest can give: who the gift is for and its size. `source` identifies the
-- wishes a list was written from, so changed wishes get new lists.
CREATE TABLE gift_ideas (
  invitation_id TEXT NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
  recipient TEXT NOT NULL,
  budget TEXT NOT NULL,
  source TEXT NOT NULL,
  ideas TEXT NOT NULL,
  PRIMARY KEY (invitation_id, recipient, budget)
);
