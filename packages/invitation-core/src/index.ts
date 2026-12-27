// Domain schemas & types
export * from './schemas/primitives';
export { imageAssetSchema, type ImageAsset } from './schemas/image';
export * from './schemas/sections';
export * from './schemas/gifts';
export * from './schemas/rsvp-reply';
export * from './schemas/theme';
export * from './schemas/invitation';
export * from './schemas/manifest';

// Models
export type * from './models/render-context';
export type * from './models/diagnostics';
export { ok, err, type Result } from './result';
export * from './errors';

// Sections
export * from './sections/definitions';
export {
  TEMPLATE_REQUIREMENTS,
  type TemplateRequirement,
  unmetRequirements,
} from './sections/requirements';
export { resolveSections } from './sections/resolve';

// Validation
export { validateInvitation, formatIssues } from './validation/validate-invitation';

// Themes
export { BASE_THEME } from './themes/defaults';
export * from './themes/fonts';
export { mergeTheme, filterPatch } from './themes/merge';
export {
  contrastRatio,
  relativeLuminance,
  MIN_TEXT_CONTRAST,
  MIN_LARGE_TEXT_CONTRAST,
} from './themes/contrast';
export {
  themeToCssVariables,
  serializeCssVariables,
  TYPE_SCALE_STEPS,
  type CssVariables,
  type CssVariableName,
} from './themes/css';
export { resolveTheme, checkContrast, type ResolvedTheme } from './themes/resolve';
export { THEME_PATHS } from './themes/paths';

// Localization
export * from './localization/locales';
export {
  ENGINE_MESSAGES,
  MESSAGE_KEYS,
  type MessageKey,
  type Messages,
  type TemplateMessageKey,
} from './localization/messages/index';
export * from './localization/translate';
export { getFormatters, type Formatters, type DateParts } from './localization/format';
export { wallClockToEpochMs, timeZoneOffsetMs } from './localization/timezone';
export { resolveLocale, type ResolvedLocale } from './localization/resolve';

// Registry
export * from './registry/registry';
export { validateManifest } from './registry/validate-manifest';
export { compareVersions, satisfiesSpec } from './registry/semver';

// Rendering
export * from './rendering/pipeline';
export { buildRenderContext } from './rendering/build-context';
export { passthroughImageResolver, resolveImage, type ImageResolver } from './rendering/images';
export { buildCalendarFile, type CalendarOptions } from './rendering/calendar';
export { mapSearchUrl, rsvpHref } from './rendering/links';

// Scroll-World engine
export * from './scroll-world/index';
