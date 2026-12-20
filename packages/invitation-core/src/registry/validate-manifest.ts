import { TemplateContractError } from '../errors';
import { ENGINE_MESSAGES, MESSAGE_KEYS, type MessageKey } from '../localization/messages/index';
import { placeholdersOf } from '../localization/translate';
import { templateManifestSchema, type TemplateManifest } from '../schemas/manifest';
import { isDerivableSection } from '../sections/definitions';
import { checkContrast } from '../themes/resolve';
import { BASE_THEME } from '../themes/defaults';
import { mergeTheme } from '../themes/merge';
import { THEME_PATHS } from '../themes/paths';
import { formatIssues } from '../validation/validate-invitation';

const duplicates = <T>(values: readonly T[]): T[] =>
  values.filter((value, index) => values.indexOf(value) !== index);

const sameSet = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && [...a].sort().join('\u0000') === [...b].sort().join('\u0000');

const checkMessages = (manifest: TemplateManifest, problems: string[]): void => {
  const isEngineKey = (key: string): key is MessageKey => (MESSAGE_KEYS as string[]).includes(key);
  const templateKeysByLocale = new Map<string, string[]>();

  for (const [locale, catalog] of Object.entries(manifest.messages)) {
    if (!manifest.supportedLocales.includes(locale as never)) {
      problems.push(`messages.${locale}: locale is not in supportedLocales`);
      continue;
    }
    const templateKeys: string[] = [];
    for (const [key, message] of Object.entries(catalog)) {
      if (key.startsWith('template.')) {
        templateKeys.push(key);
      } else if (isEngineKey(key)) {
        const expected = placeholdersOf(ENGINE_MESSAGES.en[key]).sort().join(',');
        const actual = placeholdersOf(message).sort().join(',');
        if (expected !== actual) {
          problems.push(
            `messages.${locale}.${key}: placeholders {${actual}} must match engine {${expected}}`,
          );
        }
      } else {
        problems.push(
          `messages.${locale}.${key}: unknown engine key (template keys must start with "template.")`,
        );
      }
    }
    templateKeysByLocale.set(locale, templateKeys);
  }

  // Every supported locale must translate every template-specific key.
  const allTemplateKeys = [...new Set([...templateKeysByLocale.values()].flat())];
  for (const locale of manifest.supportedLocales) {
    const keys = templateKeysByLocale.get(locale) ?? [];
    for (const key of allTemplateKeys) {
      if (!keys.includes(key))
        problems.push(`messages.${locale}: missing translation for "${key}"`);
    }
  }
  for (const key of allTemplateKeys) {
    const signatures = manifest.supportedLocales.map((locale) =>
      placeholdersOf(manifest.messages[locale]?.[key] ?? '').sort(),
    );
    const [first = [], ...rest] = signatures;
    if (rest.some((sig) => !sameSet(sig, first))) {
      problems.push(`messages: "${key}" uses different placeholders across locales`);
    }
  }
};

/**
 * Validates a manifest structurally (Zod) and semantically (cross-field rules), throwing a
 * `TemplateContractError` that lists every problem at once.
 */
export const validateManifest = (input: unknown): TemplateManifest => {
  const parsed = templateManifestSchema.safeParse(input);
  const idForErrors =
    typeof input === 'object' && input !== null && 'id' in input ? String(input.id) : '(unknown)';
  if (!parsed.success) {
    throw new TemplateContractError(
      idForErrors,
      formatIssues(parsed.error).map((issue) => `${issue.path || '(root)'}: ${issue.message}`),
    );
  }

  const manifest = parsed.data;
  const problems: string[] = [];
  const { order, required } = manifest.sections;

  for (const dup of duplicates(order)) problems.push(`sections.order: "${dup}" listed twice`);
  for (const dup of duplicates(manifest.supportedLocales))
    problems.push(`supportedLocales: "${dup}" listed twice`);
  for (const type of required) {
    if (!order.includes(type))
      problems.push(`sections.required: "${type}" is not in sections.order`);
    if (!isDerivableSection(type)) {
      problems.push(
        `sections.required: "${type}" cannot be required (its content cannot be derived)`,
      );
    }
  }
  if (manifest.previewImage.alt === '')
    problems.push('previewImage.alt: preview images need alt text');

  for (const rule of manifest.theme.customizable) {
    if (!THEME_PATHS.has(rule)) problems.push(`theme.customizable: "${rule}" is not a theme path`);
  }

  checkMessages(manifest, problems);

  // Templates must ship accessible defaults: their own palettes may not fail contrast.
  const variants: [string, TemplateManifest['theme']['defaults'][]][] = [
    ['defaults', [manifest.theme.defaults]],
    ...Object.entries(manifest.theme.presets).map(
      ([name, preset]): [string, TemplateManifest['theme']['defaults'][]] => [
        `presets.${name}`,
        [manifest.theme.defaults, preset.tokens],
      ],
    ),
  ];
  for (const [label, layers] of variants) {
    for (const diagnostic of checkContrast(mergeTheme(BASE_THEME, ...layers))) {
      problems.push(`theme.${label}: ${diagnostic.message} (${diagnostic.path ?? ''})`);
    }
  }

  if (problems.length > 0) throw new TemplateContractError(manifest.id, problems);
  return manifest;
};
