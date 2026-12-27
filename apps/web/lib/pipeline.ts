import 'server-only';
import {
  createRenderPipeline,
  type InvitationError,
  type PipelineStage,
} from '@everlune/invitation-core';
import { BROKEN_INVITATION, SAMPLES } from '@everlune/fixtures';
import { templateRegistry } from '@everlune/invitation-templates';
import { cache } from 'react';
import { nextImageResolver } from './image-resolver';
import { invitationSource } from './invitation-source';

const SLOW_STAGE_MS = 50;

/** The built-in examples (samples and fixtures): their reply forms save nothing. */
const EXAMPLE_IDS: ReadonlySet<string> = new Set([
  ...SAMPLES.map((sample) => sample.invitation.id),
  BROKEN_INVITATION.id,
]);

/**
 * Observability: stage timings are reported only when a stage is unexpectedly slow, keeping
 * logs quiet in the normal case. Wire `onStage` to a metrics backend in production.
 */
const onStage = (stage: PipelineStage, durationMs: number): void => {
  if (durationMs > SLOW_STAGE_MS)
    console.warn(`[everlune] slow pipeline stage "${stage}": ${durationMs.toFixed(1)}ms`);
};

export const pipeline = createRenderPipeline({
  registry: templateRegistry,
  resolveImage: nextImageResolver,
  calendarUrl: (id) => `/i/${id}/calendar.ics`,
  // Couples' invitations store their guests' replies; examples show the form without saving.
  rsvpUrl: (id) => (EXAMPLE_IDS.has(id) ? undefined : `/i/${id}/rsvp`),
  giftsUrl: (id) => `/i/${id}/gifts`,
  onStage,
  now: () => performance.now(),
});

/** Request-scoped memoisation: layout, page and metadata share one pipeline run. */
export const loadInvitation = cache((slug: string) => pipeline.load(invitationSource, slug));

/** Logs full error details server-side. Guests only ever see generic copy. */
export const reportInvitationError = (
  error: InvitationError,
  context: Record<string, string>,
): void => {
  console.error('[everlune] invitation failed', {
    ...context,
    code: error.code,
    message: error.message,
    issues: error.issues,
    cause: error.cause instanceof Error ? error.cause.message : error.cause,
  });
};
