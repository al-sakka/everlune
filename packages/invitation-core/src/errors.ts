/**
 * Fatal pipeline failures. Each carries a stable `code` for programmatic handling and
 * an internal `message` for logs. Public pages must map codes to their own safe copy
 * (see `isNotFoundError`) and never render `message` or `issues` to guests.
 */
export type InvitationErrorCode =
  | 'INVITATION_NOT_FOUND'
  | 'SOURCE_FAILED'
  | 'INVALID_INVITATION'
  | 'TEMPLATE_NOT_FOUND'
  | 'TEMPLATE_VERSION_NOT_FOUND'
  | 'LOCALE_NOT_SUPPORTED'
  | 'TEMPLATE_REQUIREMENT_UNMET'
  | 'TEMPLATE_LOAD_FAILED';

export interface ValidationIssue {
  /** Dotted path, e.g. `sections.2.data.images.0.src`. Empty for root-level issues. */
  readonly path: string;
  readonly message: string;
}

export class InvitationError extends Error {
  override readonly name = 'InvitationError';
  readonly code: InvitationErrorCode;
  readonly issues: readonly ValidationIssue[];

  constructor(
    code: InvitationErrorCode,
    message: string,
    options: { issues?: readonly ValidationIssue[]; cause?: unknown } = {},
  ) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.code = code;
    this.issues = options.issues ?? [];
  }
}

/** Codes that should surface as HTTP 404 rather than a server error. */
export const isNotFoundError = (error: InvitationError): boolean =>
  error.code === 'INVITATION_NOT_FOUND';

/** Thrown when a template manifest or implementation violates the template contract. */
export class TemplateContractError extends Error {
  override readonly name = 'TemplateContractError';
  readonly templateId: string;
  readonly problems: readonly string[];

  constructor(templateId: string, problems: readonly string[]) {
    super(
      `Template "${templateId}" violates the template contract:\n${problems.map((p) => `  - ${p}`).join('\n')}`,
    );
    this.templateId = templateId;
    this.problems = problems;
  }
}
