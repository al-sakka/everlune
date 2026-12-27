import { InvitationError } from '../errors';
import { resolveLocale } from '../localization/resolve';
import type { RenderContext } from '../models/render-context';
import type { TemplateRegistry } from '../registry/registry';
import { err, ok, type Result } from '../result';
import type { TemplateManifest } from '../schemas/manifest';
import { unmetRequirements } from '../sections/requirements';
import { resolveSections } from '../sections/resolve';
import { resolveTheme } from '../themes/resolve';
import { validateInvitation } from '../validation/validate-invitation';
import { buildRenderContext } from './build-context';
import { passthroughImageResolver, type ImageResolver } from './images';

/**
 * The rendering pipeline. Stages (each a pure function in its own module):
 *
 *   load → validate → resolveTemplate → resolveLocale → resolveTheme
 *        → resolveSections (customizations) → buildContext → loadTemplate
 *
 * Rendering itself and interactive enhancement belong to the framework adapter.
 * Deterministic: no stage reads the clock, randomness or ambient locale/time zone.
 */

export type PipelineStage =
  | 'load'
  | 'validate'
  | 'resolveTemplate'
  | 'resolveLocale'
  | 'resolveTheme'
  | 'resolveSections'
  | 'buildContext'
  | 'loadTemplate';

/** Where invitations come from (database, CMS, fixtures). Returns `undefined` when absent. */
export interface InvitationSource {
  load(id: string): Promise<unknown>;
}

export interface PipelineOptions<TImpl> {
  readonly registry: TemplateRegistry<TImpl>;
  readonly resolveImage?: ImageResolver;
  /** Builds the calendar (.ics) URL for an invitation, if the host serves one. */
  readonly calendarUrl?: (invitationId: string) => string;
  /**
   * Builds the URL the built-in reply form posts to, if the host stores replies for this
   * invitation (`undefined` for examples: the form then works without saving).
   */
  readonly rsvpUrl?: (invitationId: string) => string | undefined;
  /** Endpoint that answers with gift ideas; offered only when the couple gave their wishes. */
  readonly giftsUrl?: (invitationId: string) => string;
  /** Observability hook, called after each stage with its duration in ms. */
  readonly onStage?: (stage: PipelineStage, durationMs: number) => void;
  /** Clock used only for stage timings. */
  readonly now?: () => number;
}

export interface PrepareOptions {
  /** Render with a different template than the invitation specifies (preview tooling). */
  readonly templateOverride?: { readonly id: string; readonly version?: string };
}

export interface PreparedContext {
  readonly context: RenderContext;
  readonly manifest: TemplateManifest;
}

export interface PreparedInvitation<TImpl> extends PreparedContext {
  readonly template: TImpl;
}

export interface RenderPipeline<TImpl> {
  /** Runs every synchronous stage. Useful for metadata, tests and non-rendering consumers. */
  prepareContext(
    input: unknown,
    options?: PrepareOptions,
  ): Result<PreparedContext, InvitationError>;
  /** Runs all stages and loads the template implementation. */
  prepare(
    input: unknown,
    options?: PrepareOptions,
  ): Promise<Result<PreparedInvitation<TImpl>, InvitationError>>;
  /** Loads the invitation from a source, then `prepare`s it. */
  load(
    source: InvitationSource,
    id: string,
    options?: PrepareOptions,
  ): Promise<Result<PreparedInvitation<TImpl>, InvitationError>>;
}

export const createRenderPipeline = <TImpl>(
  options: PipelineOptions<TImpl>,
): RenderPipeline<TImpl> => {
  const { registry, onStage } = options;
  const imageResolver = options.resolveImage ?? passthroughImageResolver;
  const now = options.now ?? Date.now;
  const rsvpUrlOf = (id: string): { rsvpUrl?: string } => {
    const url = options.rsvpUrl?.(id);
    return url === undefined ? {} : { rsvpUrl: url };
  };

  const timed = <T>(stage: PipelineStage, run: () => T): T => {
    if (!onStage) return run();
    const start = now();
    try {
      return run();
    } finally {
      onStage(stage, now() - start);
    }
  };

  const prepareContext: RenderPipeline<TImpl>['prepareContext'] = (input, prepareOptions = {}) => {
    const validated = timed('validate', () => validateInvitation(input));
    if (!validated.ok) return validated;
    const invitation = validated.value;

    const manifestResult = timed('resolveTemplate', () => {
      const ref = prepareOptions.templateOverride ?? invitation.template;
      const resolved = registry.resolve(ref.id, ref.version);
      if (!resolved.ok) return resolved;
      const unmet = unmetRequirements(invitation, resolved.value.requiredContent);
      if (unmet.length > 0) {
        return err(
          new InvitationError(
            'TEMPLATE_REQUIREMENT_UNMET',
            `Template "${resolved.value.id}" requires ${unmet.join(', ')}`,
          ),
        );
      }
      return resolved;
    });
    if (!manifestResult.ok) return manifestResult;
    const manifest = manifestResult.value;

    const localeResult = timed('resolveLocale', () => resolveLocale(invitation, manifest));
    if (!localeResult.ok) return localeResult;
    const locale = localeResult.value;

    const themed = timed('resolveTheme', () =>
      resolveTheme(manifest, invitation.theme, locale.definition),
    );
    const sectioned = timed('resolveSections', () => resolveSections(invitation, manifest));

    const context = timed('buildContext', () =>
      buildRenderContext({
        invitation,
        manifest,
        locale: locale.definition,
        formatters: locale.formatters,
        messages: locale.messages,
        theme: themed.theme,
        sections: sectioned.sections,
        diagnostics: [...themed.diagnostics, ...sectioned.diagnostics],
        resolveImage: imageResolver,
        ...(options.calendarUrl ? { calendarUrl: options.calendarUrl(invitation.id) } : {}),
        ...rsvpUrlOf(invitation.id),
        ...(options.giftsUrl ? { giftsUrl: options.giftsUrl(invitation.id) } : {}),
      }),
    );
    return ok({ context, manifest });
  };

  const prepare: RenderPipeline<TImpl>['prepare'] = async (input, prepareOptions) => {
    const prepared = prepareContext(input, prepareOptions);
    if (!prepared.ok) return prepared;
    const start = now();
    try {
      const template = await registry.load(prepared.value.manifest);
      return ok({ ...prepared.value, template });
    } catch (cause) {
      return err(
        cause instanceof InvitationError
          ? cause
          : new InvitationError('TEMPLATE_LOAD_FAILED', 'Template failed to load', { cause }),
      );
    } finally {
      onStage?.('loadTemplate', now() - start);
    }
  };

  const load: RenderPipeline<TImpl>['load'] = async (source, id, prepareOptions) => {
    const start = now();
    let raw: unknown;
    try {
      raw = await source.load(id);
    } catch (cause) {
      return err(
        new InvitationError('SOURCE_FAILED', `Failed to load invitation "${id}"`, { cause }),
      );
    } finally {
      onStage?.('load', now() - start);
    }
    if (raw === undefined || raw === null) {
      return err(new InvitationError('INVITATION_NOT_FOUND', `Invitation "${id}" does not exist`));
    }
    return prepare(raw, prepareOptions);
  };

  return { prepareContext, prepare, load };
};
