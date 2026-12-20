/**
 * Non-fatal findings produced while preparing an invitation. They never block rendering
 * but are surfaced to logs, the preview tool and (later) the editor UI.
 */
export type DiagnosticCode =
  | 'SECTION_UNSUPPORTED'
  | 'SECTION_REQUIRED_ADDED'
  | 'SECTION_REQUIRED_FORCED_VISIBLE'
  | 'THEME_PRESET_UNKNOWN'
  | 'THEME_CUSTOMIZATION_REJECTED'
  | 'THEME_LOW_CONTRAST';

export interface Diagnostic {
  readonly severity: 'info' | 'warning';
  readonly code: DiagnosticCode;
  readonly message: string;
  /** Dotted path into the invitation or theme the finding relates to. */
  readonly path?: string;
}
