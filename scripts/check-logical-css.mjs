#!/usr/bin/env node
/**
 * RTL guard: fails if invitation CSS uses physical (left/right) properties or values.
 *
 * Everlune renders Arabic (RTL) and English (LTR) from the same stylesheets, which only works
 * when layout is expressed with logical properties (inline/block, start/end). This check keeps
 * physical directions from creeping back in. Escape hatch for a justified exception:
 * put `/* rtl-ok *\/` on the same line.
 */
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const targets = [
  'packages/invitation-templates/src',
  'packages/invitation-react/src',
  'apps/web/app',
  'apps/web/components',
];

const RULES = [
  {
    pattern: /(?<![\w-])(margin|padding|border|inset)-(left|right)\b/,
    fix: '*-inline-start / *-inline-end',
  },
  {
    pattern: /(?<![\w-])border-(top|bottom)-(left|right)-radius\b/,
    fix: 'border-start-start-radius etc.',
  },
  { pattern: /(?<![\w-])(left|right)\s*:/, fix: 'inset-inline-start / inset-inline-end' },
  {
    pattern: /(?<![\w-])(text-align|float|clear)\s*:\s*(left|right)\b/,
    fix: 'start / end (or inline-start / inline-end)',
  },
];

const walk = async (dir) => {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const files = await Promise.all(
    entries.map((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : walk(path);
      return entry.name.endsWith('.css') ? [path] : [];
    }),
  );
  return files.flat();
};

const problems = [];
let checked = 0;
for (const target of targets) {
  for (const file of await walk(join(root, target))) {
    checked++;
    const lines = (await readFile(file, 'utf8')).split('\n');
    let inComment = false;
    lines.forEach((raw, index) => {
      // Strip comments (single- and multi-line) before matching.
      let line = raw;
      if (inComment) {
        const end = line.indexOf('*/');
        if (end === -1) return;
        line = line.slice(end + 2);
        inComment = false;
      }
      line = line.replace(/\/\*.*?\*\//g, '');
      const start = line.indexOf('/*');
      if (start !== -1) {
        line = line.slice(0, start);
        inComment = true;
      }
      if (raw.includes('rtl-ok')) return;
      for (const rule of RULES) {
        if (rule.pattern.test(line)) {
          problems.push(`${relative(root, file)}:${index + 1}: "${raw.trim()}" → use ${rule.fix}`);
        }
      }
    });
  }
}

if (problems.length > 0) {
  console.error(
    `Physical CSS directions found (breaks RTL):\n${problems.map((p) => `  ${p}`).join('\n')}`,
  );
  process.exit(1);
}
console.log(`Logical CSS check passed (${checked} stylesheets).`);
