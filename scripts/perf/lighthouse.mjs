#!/usr/bin/env node
/**
 * Lighthouse benchmark suite for invitation templates.
 *
 * Runs Lighthouse (mobile form factor, simulated slow 4G + 4x CPU slowdown — Lighthouse's
 * default "Moto G Power" profile) against every template × scenario, takes the median of N
 * runs, and writes a JSON + Markdown report to reports/performance/.
 *
 * Requires a running production server with the preview tool enabled:
 *   EVERLUNE_ENABLE_PREVIEW=1 pnpm build && EVERLUNE_ENABLE_PREVIEW=1 pnpm start
 *   pnpm perf --base http://localhost:3000 --runs 3
 *
 * Options:
 *   --base <url>        Server origin (default http://localhost:3000)
 *   --runs <n>          Runs per URL; the median performance run is reported (default 3)
 *   --templates a,b     Subset of templates
 *   --scenarios a,b     Subset of scenarios
 *   --desktop           Use the desktop profile instead of mobile
 *
 * The median run's full Lighthouse report is kept under reports/performance/raw/ (gitignored)
 * for diagnosis; open it at https://googlechrome.github.io/lighthouse/viewer/ or inspect the JSON.
 */
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import * as chromeLauncher from 'chrome-launcher';
import lighthouse from 'lighthouse';
import desktopConfig from 'lighthouse/core/config/desktop-config.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const requireFromWeb = createRequire(join(root, 'apps/web/package.json'));

const { values } = parseArgs({
  options: {
    base: { type: 'string', default: 'http://localhost:3000' },
    runs: { type: 'string', default: '3' },
    templates: { type: 'string', default: 'minimalist,luxury,floral' },
    scenarios: { type: 'string' },
    desktop: { type: 'boolean', default: false },
  },
});

/** Scenarios required by the performance plan. */
const SCENARIOS = {
  basic: {
    sample: 'en-minimal',
    description: 'Basic invitation (required content only, no images)',
  },
  gallery: { sample: 'en-gallery', description: 'Gallery-heavy invitation (hero + 8 images)' },
  'all-sections-en': { sample: 'en-classic', description: 'All sections enabled, English' },
  'all-sections-ar': { sample: 'ar-classic', description: 'All sections enabled, Arabic (RTL)' },
};

const templates = values.templates.split(',');
const scenarioIds = values.scenarios ? values.scenarios.split(',') : Object.keys(SCENARIOS);
const runs = Math.max(1, Number(values.runs));

const median = (numbers) => {
  const sorted = [...numbers].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};

const MAX_ATTEMPTS = 3;

/** Lighthouse occasionally fails a run (e.g. trace collection); such runs have no metrics. */
const runError = (lhr) => {
  if (lhr.runtimeError) return `${lhr.runtimeError.code}: ${lhr.runtimeError.message}`;
  const required = [
    'first-contentful-paint',
    'largest-contentful-paint',
    'cumulative-layout-shift',
  ];
  const missing = required.filter((id) => typeof lhr.audits[id]?.numericValue !== 'number');
  if (missing.length > 0) {
    return missing.map((id) => `${id}: ${lhr.audits[id]?.errorMessage ?? 'no value'}`).join('; ');
  }
  return null;
};

const lcpDetails = (lhr) => {
  const element =
    lhr.audits['largest-contentful-paint-element']?.details?.items?.[0]?.items?.[0]?.node;
  const phases = lhr.audits['lcp-breakdown-insight']?.details?.items?.find(
    (item) => item.type === 'table',
  )?.items;
  return {
    lcpElement: element ? `${element.nodeLabel ?? ''} <${element.selector ?? ''}>` : null,
    lcpPhases: phases
      ? Object.fromEntries(
          phases.map((phase) => [phase.subpart ?? phase.label, Math.round(phase.duration)]),
        )
      : null,
  };
};

const failingAudits = (lhr, category) =>
  lhr.categories[category].auditRefs
    .filter(
      (ref) =>
        ref.weight > 0 && lhr.audits[ref.id]?.score !== null && lhr.audits[ref.id]?.score < 1,
    )
    .map((ref) => ref.id);

const summarize = (lhr) => {
  const audits = lhr.audits;
  const resourceSummary = audits['resource-summary']?.details?.items ?? [];
  const bytesOf = (type) =>
    resourceSummary.find((item) => item.resourceType === type)?.transferSize ?? 0;
  const countOf = (type) =>
    resourceSummary.find((item) => item.resourceType === type)?.requestCount ?? 0;
  return {
    performance: Math.round(lhr.categories.performance.score * 100),
    accessibility: Math.round(lhr.categories.accessibility.score * 100),
    bestPractices: Math.round(lhr.categories['best-practices'].score * 100),
    fcpMs: Math.round(audits['first-contentful-paint'].numericValue),
    lcpMs: Math.round(audits['largest-contentful-paint'].numericValue),
    tbtMs: Math.round(audits['total-blocking-time'].numericValue),
    cls: Number(audits['cumulative-layout-shift'].numericValue.toFixed(3)),
    speedIndexMs: Math.round(audits['speed-index'].numericValue),
    totalKb: Math.round(bytesOf('total') / 1024),
    scriptKb: Math.round(bytesOf('script') / 1024),
    stylesheetKb: Math.round(bytesOf('stylesheet') / 1024),
    imageKb: Math.round(bytesOf('image') / 1024),
    fontKb: Math.round(bytesOf('font') / 1024),
    requests: countOf('total'),
    thirdPartyRequests: countOf('third-party'),
    ...lcpDetails(lhr),
    failingAccessibilityAudits: failingAudits(lhr, 'accessibility'),
  };
};

const chromePath = requireFromWeb('@playwright/test').chromium.executablePath();
// Chrome's profile dir is passed as a raw flag. Under WSL, chrome-launcher rewrites any profile
// path to a Windows path (it assumes Windows Chrome), which Linux Chrome then creates as a
// relative `C:\…` / `\\wsl.localhost\…` folder in the current directory.
const userDataDir = await mkdtemp(join(tmpdir(), 'everlune-lighthouse-'));
const chrome = await chromeLauncher.launch({
  chromePath,
  userDataDir: false,
  chromeFlags: [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    `--user-data-dir=${userDataDir}`,
  ],
});

const chromeVersion = async () => {
  const response = await fetch(`http://127.0.0.1:${chrome.port}/json/version`);
  return (await response.json()).Browser;
};

const browserVersion = await chromeVersion();
const profile = values.desktop ? 'desktop' : 'mobile';
const outDir = join(root, 'reports/performance');
const rawDir = join(outDir, 'raw', profile);
await mkdir(rawDir, { recursive: true });
const results = [];
try {
  for (const template of templates) {
    for (const scenarioId of scenarioIds) {
      const scenario = SCENARIOS[scenarioId];
      if (!scenario) throw new Error(`Unknown scenario "${scenarioId}"`);
      const url = `${values.base}/preview/${template}/${scenario.sample}`;
      // Warm the server and image-optimizer caches so we measure delivery, not first encode.
      await fetch(url);
      const samples = [];
      for (let i = 0; i < runs; i++) {
        let lhr;
        for (let attempt = 1; ; attempt++) {
          const result = await lighthouse(
            url,
            {
              port: chrome.port,
              output: 'json',
              logLevel: 'error',
              onlyCategories: ['performance', 'accessibility', 'best-practices'],
            },
            values.desktop ? desktopConfig : undefined,
          );
          const error = runError(result.lhr);
          if (!error) {
            lhr = result.lhr;
            break;
          }
          console.warn(
            `  ${template}/${scenarioId} run ${i + 1} attempt ${attempt} failed: ${error}`,
          );
          if (attempt >= MAX_ATTEMPTS)
            throw new Error(`Lighthouse kept failing for ${url}: ${error}`);
        }
        samples.push({ summary: summarize(lhr), lhr });
      }
      const medianScore = median(samples.map((s) => s.summary.performance));
      const chosen = samples.find((s) => s.summary.performance === medianScore);
      await writeFile(join(rawDir, `${template}-${scenarioId}.json`), JSON.stringify(chosen.lhr));
      results.push({ template, scenario: scenarioId, url, runs, ...chosen.summary });
      const r = chosen.summary;
      console.log(
        `${template.padEnd(11)} ${scenarioId.padEnd(16)} perf ${r.performance} a11y ${r.accessibility} ` +
          `LCP ${r.lcpMs}ms TBT ${r.tbtMs}ms CLS ${r.cls} JS ${r.scriptKb}KB total ${r.totalKb}KB`,
      );
    }
  }
} finally {
  await chrome.kill();
  await rm(userDataDir, { recursive: true, force: true });
}

const meta = {
  generatedAt: new Date().toISOString(),
  profile,
  lighthouse: JSON.parse(await readFile(join(root, 'node_modules/lighthouse/package.json'), 'utf8'))
    .version,
  chrome: browserVersion,
  conditions: values.desktop
    ? 'Lighthouse desktop preset (simulated, 10 Mbps, no CPU throttling)'
    : 'Lighthouse mobile default (simulated slow 4G: 150 ms RTT, 1.6 Mbps; 4x CPU slowdown; Moto G Power viewport)',
  runsPerUrl: runs,
};
await writeFile(
  join(outDir, `lighthouse-${profile}.json`),
  `${JSON.stringify({ meta, results }, null, 2)}\n`,
);

const header =
  '| Template | Scenario | Perf | A11y | BP | FCP | LCP | TBT | CLS | JS | CSS | Fonts | Images | Total | Req | 3rd-party |\n' +
  '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|';
const rows = results.map(
  (r) =>
    `| ${r.template} | ${r.scenario} | ${r.performance} | ${r.accessibility} | ${r.bestPractices} | ${r.fcpMs} ms | ${r.lcpMs} ms | ${r.tbtMs} ms | ${r.cls} | ${r.scriptKb} KB | ${r.stylesheetKb} KB | ${r.fontKb} KB | ${r.imageKb} KB | ${r.totalKb} KB | ${r.requests} | ${r.thirdPartyRequests} |`,
);
const markdown = `# Lighthouse results (${profile})\n\n- Generated: ${meta.generatedAt}\n- Conditions: ${meta.conditions}\n- Runs per URL: ${runs} (median performance run reported)\n\n${header}\n${rows.join('\n')}\n`;
await writeFile(join(outDir, `lighthouse-${profile}.md`), markdown);
console.log(`\nReport written to reports/performance/lighthouse-${profile}.{json,md}`);
