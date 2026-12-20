import type { InvitationSource } from '@everlune/invitation-core';
import { BROKEN_INVITATION, SAMPLES } from '@everlune/fixtures';

/**
 * Invitation storage for this milestone: the fixture samples. The engine only sees the
 * `InvitationSource` interface, so swapping in a database is a change to this file alone.
 * Records are returned as `unknown` — the pipeline validates everything it loads.
 */
const records = new Map<string, unknown>([
  ...SAMPLES.map((sample) => [sample.invitation.id, sample.invitation] as const),
  [BROKEN_INVITATION.id, BROKEN_INVITATION],
]);

export const invitationSource: InvitationSource = {
  load: (id) => Promise.resolve(records.get(id)),
};

/** Slugs pre-rendered at build time (valid samples only). */
export const staticInvitationSlugs = (): string[] => SAMPLES.map((sample) => sample.invitation.id);
