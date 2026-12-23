import 'server-only';
import type { InvitationSource } from '@everlune/invitation-core';
import { BROKEN_INVITATION, SAMPLES } from '@everlune/fixtures';
import { findPublished } from './server/invitations';
import { getPlatform } from './server/platform';

/**
 * Where invitations come from: the built-in samples, then invitations published from the
 * editor (stored in D1). The engine only sees the `InvitationSource` interface. Records are
 * returned as `unknown`: the pipeline validates everything it loads.
 */
const records = new Map<string, unknown>([
  ...SAMPLES.map((sample) => [sample.invitation.id, sample.invitation] as const),
  [BROKEN_INVITATION.id, BROKEN_INVITATION],
]);

export const invitationSource: InvitationSource = {
  load: async (id) => {
    const sample = records.get(id);
    if (sample !== undefined) return sample;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || id.length > 64) return undefined;
    return findPublished((await getPlatform()).db, id);
  },
};

/** Slugs pre-rendered at build time (valid samples only). */
export const staticInvitationSlugs = (): string[] => SAMPLES.map((sample) => sample.invitation.id);
