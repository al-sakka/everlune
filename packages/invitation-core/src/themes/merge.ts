import type { ThemePatch, ThemeTokens } from '../schemas/theme';

type PlainObject = Record<string, unknown>;

const isPlainObject = (value: unknown): value is PlainObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Deep-merges plain objects. Later layers win leaf-by-leaf; `undefined` never overrides.
 * Pure: inputs are not mutated.
 */
const deepMerge = (base: PlainObject, patch: PlainObject): PlainObject => {
  const result: PlainObject = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    const current = result[key];
    result[key] =
      isPlainObject(current) && isPlainObject(value) ? deepMerge(current, value) : value;
  }
  return result;
};

/** Applies patches left-to-right on top of complete tokens. */
export const mergeTheme = (base: ThemeTokens, ...patches: readonly ThemePatch[]): ThemeTokens =>
  patches.reduce<PlainObject>(
    (acc, patch) => deepMerge(acc, patch),
    base as unknown as PlainObject,
  ) as unknown as ThemeTokens;

/** Lists the dotted leaf paths set in a patch, e.g. `colors.primary`. */
export const patchLeafPaths = (patch: ThemePatch): string[] => {
  const paths: string[] = [];
  const walk = (node: PlainObject, prefix: string): void => {
    for (const [key, value] of Object.entries(node)) {
      if (value === undefined) continue;
      const path = prefix ? `${prefix}.${key}` : key;
      if (isPlainObject(value)) walk(value, path);
      else paths.push(path);
    }
  };
  walk(patch, '');
  return paths;
};

/** True when `path` is `rule` or nested under it (segment-aware prefix match). */
export const pathMatchesRule = (path: string, rule: string): boolean =>
  path === rule || path.startsWith(`${rule}.`);

/**
 * Keeps only the leaves of `patch` allowed by `rules`. Returns the filtered patch and the
 * rejected paths so callers can report them.
 */
export const filterPatch = (
  patch: ThemePatch,
  rules: readonly string[],
): { readonly allowed: ThemePatch; readonly rejected: readonly string[] } => {
  const rejected: string[] = [];
  const filter = (node: PlainObject, prefix: string): PlainObject => {
    const out: PlainObject = {};
    for (const [key, value] of Object.entries(node)) {
      if (value === undefined) continue;
      const path = prefix ? `${prefix}.${key}` : key;
      if (isPlainObject(value)) {
        const child = filter(value, path);
        if (Object.keys(child).length > 0) out[key] = child;
      } else if (rules.some((rule) => pathMatchesRule(path, rule))) {
        out[key] = value;
      } else {
        rejected.push(path);
      }
    }
    return out;
  };
  return { allowed: filter(patch, ''), rejected };
};
