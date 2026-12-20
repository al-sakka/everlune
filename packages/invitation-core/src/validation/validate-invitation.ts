import type { z } from 'zod';
import { InvitationError, type ValidationIssue } from '../errors';
import { err, ok, type Result } from '../result';
import { invitationSchema, type Invitation } from '../schemas/invitation';

export const formatIssues = (error: z.ZodError): ValidationIssue[] =>
  error.issues.map((issue) => ({
    path: issue.path.map(String).join('.'),
    message: issue.message,
  }));

/**
 * Validates untrusted invitation data. Data produced by our own editor goes through the
 * same gate: storage can be corrupted, migrated incorrectly or tampered with.
 */
export const validateInvitation = (input: unknown): Result<Invitation, InvitationError> => {
  const parsed = invitationSchema.safeParse(input);
  if (parsed.success) return ok(parsed.data);
  const issues = formatIssues(parsed.error);
  const summary = issues
    .slice(0, 5)
    .map((issue) => `${issue.path || '(root)'}: ${issue.message}`)
    .join('; ');
  return err(
    new InvitationError('INVALID_INVITATION', `Invitation failed validation: ${summary}`, {
      issues,
    }),
  );
};
