#!/usr/bin/env node
/**
 * Scaffolds a new Everlune template as a working clone of Floral, ready to be redesigned.
 *
 *   node .claude/skills/everlune-moods/scripts/scaffold-template.mjs <id> "<English Name>"
 *
 * - copies packages/invitation-templates/src/templates/floral → …/templates/<id>
 *   (generated *.styles.ts, *.island.ts and stylesheet.ts are rebuilt, not copied; the shared
 *   opening modules are imported from src/shared/opening, not copied)
 * - renames identifiers: floralWorld/floralScenes/floralManifest → <camel>…, ornament symbol ids,
 *   the CSS module, asset paths, template and world ids, "Floral" in comments and names
 * - marks every file with a TODO(everlune-moods) line to redesign it
 * - copies apps/web/public/templates/floral/* to …/<id>/ as placeholders
 * - rebuilds the template styles
 *
 * It does not register the template or touch apps/web code: see the skill's SKILL.md.
 * Nothing is overwritten: it stops if the target folder exists.
 */
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const PACKAGE = join(ROOT, 'packages/invitation-templates');
const TEMPLATES = join(PACKAGE, 'src/templates');
const SHARED_OPENING = join(PACKAGE, 'src/shared/opening');
const PUBLIC = join(ROOT, 'apps/web/public/templates');
const SOURCE_ID = 'floral';

const fail = (message) => {
  console.error(`scaffold-template: ${message}`);
  process.exit(1);
};

const [id, name] = process.argv.slice(2);
if (!id || !name) fail('usage: scaffold-template.mjs <id> "<English Name>"');
if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(id))
  fail(`id "${id}" must be kebab-case (e.g. celestial, art-deco)`);
if (id === SOURCE_ID) fail('choose a new id');
if (/floral/i.test(id) || /floral/i.test(name))
  fail('the id and name must not contain "floral" (it is renamed by text replacement)');
if (existsSync(join(TEMPLATES, id)))
  fail(`src/templates/${id} already exists; nothing was changed`);
for (const file of ['opening-script.ts', 'opening-navigation.ts']) {
  if (!existsSync(join(SHARED_OPENING, file))) {
    fail(
      `src/shared/opening/${file} is missing. Move the shared opening modules out of Floral first ` +
        '(references/opening.md § Shared modules), so every template uses one navigation flag.',
    );
  }
}

const camel = id.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());

/** Generated files (rebuilt below) and the shared opening modules are not copied. */
const skip = (file) =>
  file.endsWith('.styles.ts') ||
  file.endsWith('.island.ts') ||
  file === 'stylesheet.ts' ||
  file === 'opening-script.ts' ||
  file === 'opening-navigation.ts';

const transform = (text) =>
  text
    .replace(/(['"])\.\/opening-(script|navigation)\1/g, '$1../../shared/opening/opening-$2$1')
    .replace(/\bfloral(?=[A-Z])/g, camel)
    .replace(/everlune-floral-/g, `everlune-${id}-`)
    .replace(/\/templates\/floral\//g, `/templates/${id}/`)
    .replace(/\bfloral\.(styles|module\.css)\b/g, `${id}.$1`)
    .replace(/\bid: 'floral'/g, `id: '${id}'`)
    .replace(/\blazyOpening\('floral'/g, `lazyOpening('${id}'`)
    .replace(/\bFloral\b/g, name)
    .replace(
      /name: \{ en: ('[^']*'), ar: '[^']*' \}/,
      `name: { en: $1, ar: 'TODO(everlune-moods): Arabic name' }`,
    );

const banner = (file) => {
  const note = `TODO(everlune-moods): copied from Floral; redesign for ${name} (see .claude/skills/everlune-moods).`;
  return file.endsWith('.css') ? `/* ${note} */\n` : `// ${note}\n`;
};

const source = join(TEMPLATES, SOURCE_ID);
const target = join(TEMPLATES, id);
mkdirSync(target);
const written = [];
const leftovers = [];
for (const file of readdirSync(source).sort()) {
  if (skip(file)) continue;
  const out = file === `${SOURCE_ID}.module.css` ? `${id}.module.css` : file;
  const text = transform(readFileSync(join(source, file), 'utf8'));
  // Keep 'use client' first: it must stay the first statement of the island.
  const withBanner = text.startsWith("'use client';")
    ? text.replace("'use client';\n", `'use client';\n${banner(file)}`)
    : banner(file) + text;
  writeFileSync(join(target, out), withBanner);
  written.push(out);
  if (/floral/i.test(text)) leftovers.push(out);
}

const publicSource = join(PUBLIC, SOURCE_ID);
const publicTarget = join(PUBLIC, id);
const assets = [];
if (existsSync(publicSource) && !existsSync(publicTarget)) {
  mkdirSync(publicTarget);
  for (const file of readdirSync(publicSource)) {
    copyFileSync(join(publicSource, file), join(publicTarget, file));
    assets.push(file);
  }
}

execFileSync('node', ['scripts/build-styles.mjs'], { cwd: PACKAGE, stdio: 'inherit' });

console.log(`
Created packages/invitation-templates/src/templates/${id}/ (${written.length} files):
  ${written.join(', ')}
${assets.length ? `Placeholder assets in apps/web/public/templates/${id}/: ${assets.join(', ')} (replace them)\n` : ''}${
  leftovers.length ? `Still mentioning Floral (review): ${leftovers.join(', ')}\n` : ''
}
Next:
  1. Register it in packages/invitation-templates/src/registry.ts:
       import { ${camel}Manifest } from './templates/${id}/manifest';
       { manifest: ${camel}Manifest, load: () => import('./templates/${id}/template').then((m) => m.default) },
  2. pnpm test   (the untouched clone must pass before you redesign it)
  3. Redesign: manifest → ornaments → world/scenes/CSS → cinema → opening (SKILL.md steps 4–6)
  4. grep -rn "TODO(everlune-moods)" packages apps   must be empty when you finish
`);
