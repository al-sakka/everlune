import { InvitationError, TemplateContractError } from '../errors';
import type { Locale } from '../localization/locales';
import { err, ok, type Result } from '../result';
import type { TemplateManifest } from '../schemas/manifest';
import { compareVersions, satisfiesSpec } from './semver';
import { validateManifest } from './validate-manifest';

/**
 * A registered template: its manifest (eager, pure data) plus a loader for its rendering
 * implementation (lazy). `TImpl` is adapter-specific — the core never inspects it.
 */
export interface TemplateEntry<TImpl> {
  readonly manifest: unknown;
  readonly load: () => Promise<TImpl>;
}

/** Template metadata for listings (galleries, pickers). */
export interface TemplateSummary {
  readonly id: string;
  readonly version: string;
  readonly name: TemplateManifest['name'];
  readonly description: TemplateManifest['description'];
  readonly previewImage: TemplateManifest['previewImage'];
  readonly supportedLocales: readonly Locale[];
  readonly presets: readonly { readonly id: string; readonly name: TemplateManifest['name'] }[];
}

export interface TemplateRegistryOptions<TImpl> {
  /**
   * Adapter hook that verifies a loaded implementation satisfies its manifest
   * (e.g. that every declared section has a component). Throw to reject it.
   */
  readonly validateImplementation?: (manifest: TemplateManifest, implementation: TImpl) => void;
}

export interface TemplateRegistry<TImpl> {
  /** Validates and registers a template. Throws `TemplateContractError` on any violation. */
  register(entry: TemplateEntry<TImpl>): TemplateManifest;
  /** Resolves a manifest by id and optional version spec (`"1"` or `"1.2.0"`). Latest wins. */
  resolve(id: string, versionSpec?: string): Result<TemplateManifest, InvitationError>;
  /** Loads (once) and returns the implementation for a resolved manifest. */
  load(manifest: TemplateManifest): Promise<TImpl>;
  /** Latest version of every template, sorted by id. */
  list(): TemplateSummary[];
  /** All registered versions of a template, newest first. */
  versions(id: string): string[];
}

interface Registration<TImpl> {
  readonly manifest: TemplateManifest;
  readonly load: () => Promise<TImpl>;
  pending?: Promise<TImpl>;
}

const keyOf = (id: string, version: string): string => `${id}@${version}`;

const summarize = (manifest: TemplateManifest): TemplateSummary => ({
  id: manifest.id,
  version: manifest.version,
  name: manifest.name,
  description: manifest.description,
  previewImage: manifest.previewImage,
  supportedLocales: manifest.supportedLocales,
  presets: Object.entries(manifest.theme.presets).map(([id, preset]) => ({
    id,
    name: preset.name,
  })),
});

export const createTemplateRegistry = <TImpl>(
  options: TemplateRegistryOptions<TImpl> = {},
): TemplateRegistry<TImpl> => {
  const byKey = new Map<string, Registration<TImpl>>();
  const versionsById = new Map<string, string[]>();

  const register: TemplateRegistry<TImpl>['register'] = (entry) => {
    const manifest = validateManifest(entry.manifest);
    const key = keyOf(manifest.id, manifest.version);
    if (byKey.has(key)) {
      throw new TemplateContractError(manifest.id, [
        `version ${manifest.version} is already registered`,
      ]);
    }
    byKey.set(key, { manifest, load: entry.load });
    const versions = [...(versionsById.get(manifest.id) ?? []), manifest.version];
    versionsById.set(
      manifest.id,
      versions.sort((a, b) => compareVersions(b, a)),
    );
    return manifest;
  };

  const resolve: TemplateRegistry<TImpl>['resolve'] = (id, versionSpec) => {
    const versions = versionsById.get(id);
    if (!versions) {
      return err(new InvitationError('TEMPLATE_NOT_FOUND', `Template "${id}" is not registered`));
    }
    const version =
      versionSpec === undefined ? versions[0] : versions.find((v) => satisfiesSpec(v, versionSpec));
    const registration = version === undefined ? undefined : byKey.get(keyOf(id, version));
    if (!registration) {
      return err(
        new InvitationError(
          'TEMPLATE_VERSION_NOT_FOUND',
          `Template "${id}" has no version matching "${versionSpec ?? 'latest'}" (available: ${versions.join(', ')})`,
        ),
      );
    }
    return ok(registration.manifest);
  };

  const load: TemplateRegistry<TImpl>['load'] = (manifest) => {
    const registration = byKey.get(keyOf(manifest.id, manifest.version));
    if (!registration) {
      return Promise.reject(
        new InvitationError(
          'TEMPLATE_NOT_FOUND',
          `Template "${keyOf(manifest.id, manifest.version)}" is not registered`,
        ),
      );
    }
    registration.pending ??= registration
      .load()
      .then((implementation) => {
        options.validateImplementation?.(registration.manifest, implementation);
        return implementation;
      })
      .catch((cause: unknown) => {
        // Do not cache failures: a transient chunk-load error must be retryable.
        delete registration.pending;
        throw new InvitationError(
          'TEMPLATE_LOAD_FAILED',
          `Failed to load template "${keyOf(manifest.id, manifest.version)}"`,
          { cause },
        );
      });
    return registration.pending;
  };

  const list: TemplateRegistry<TImpl>['list'] = () =>
    [...versionsById.entries()]
      .sort(([a], [b]) => a.localeCompare(b, 'en'))
      .flatMap(([id, versions]) => {
        const latest = versions[0];
        const registration = latest === undefined ? undefined : byKey.get(keyOf(id, latest));
        return registration ? [summarize(registration.manifest)] : [];
      });

  const versions: TemplateRegistry<TImpl>['versions'] = (id) => [...(versionsById.get(id) ?? [])];

  return { register, resolve, load, list, versions };
};
