import { COLOR_TOKENS } from '../schemas/theme';
import { SECTION_TYPES } from '../sections/definitions';
import { BASE_THEME } from './defaults';

const leafPaths = (node: Record<string, unknown>, prefix = ''): string[] =>
  Object.entries(node).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === 'object' && value !== null
      ? leafPaths(value as Record<string, unknown>, path)
      : [path];
  });

const LEAVES = [
  ...leafPaths({ ...BASE_THEME, sections: {} }).filter((p) => !p.startsWith('colors.')),
  ...COLOR_TOKENS.map((token) => `colors.${token}`),
  ...SECTION_TYPES.flatMap((type) => [`sections.${type}.background`, `sections.${type}.text`]),
];

/** Every addressable theme path, including group prefixes (`colors`, `typography.heading`, ...). */
export const THEME_PATHS: ReadonlySet<string> = new Set(
  LEAVES.flatMap((leaf) => {
    const segments = leaf.split('.');
    return segments.map((_, i) => segments.slice(0, i + 1).join('.'));
  }),
);
