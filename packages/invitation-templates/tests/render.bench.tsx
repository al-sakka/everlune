/**
 * Server-side rendering cost per template: full pipeline (validate → context) plus React
 * static rendering. Run with `pnpm bench`. Template implementations are pre-loaded so the
 * benchmark measures steady-state request cost, not module loading.
 */
import { getSample } from '@everlune/fixtures';
import { createRenderPipeline } from '@everlune/invitation-core';
import { InvitationView } from '@everlune/invitation-react';
import { renderToString } from 'react-dom/server';
import { test } from 'vitest';
import { createEverluneTemplateRegistry } from '../src/index';

const registry = createEverluneTemplateRegistry();
const pipeline = createRenderPipeline({ registry });
const templates = registry.list();

for (const { id } of templates) {
  const resolved = registry.resolve(id);
  if (resolved.ok) await registry.load(resolved.value);
}

const input = (sampleId: string) => {
  const sample = getSample(sampleId);
  if (!sample) throw new Error(`missing sample ${sampleId}`);
  return sample.invitation;
};

const renderOnce = async (sampleId: string, templateId: string) => {
  const result = await pipeline.prepare(input(sampleId), { templateOverride: { id: templateId } });
  if (!result.ok) throw result.error;
  renderToString(
    <InvitationView context={result.value.context} template={result.value.template} />,
  );
};

// Vitest 5 benchmark API: `bench` comes from the test context; `bench.compare` prints a table.
for (const sampleId of ['en-minimal', 'en-classic', 'ar-classic']) {
  test(`prepare + render: ${sampleId}`, async ({ bench }) => {
    const registrations = templates.map(({ id }) => bench(id, () => renderOnce(sampleId, id)));
    const [first, second, ...rest] = registrations;
    if (first && second) await bench.compare(first, second, ...rest);
    else if (first) await first.run();
  });
}

test('pipeline only (no React)', async ({ bench }) => {
  const run = (sampleId: string) => () => {
    const result = pipeline.prepareContext(input(sampleId), {
      templateOverride: { id: 'minimalist' },
    });
    if (!result.ok) throw result.error;
  };
  await bench.compare(
    bench('en-minimal', run('en-minimal')),
    bench('en-classic', run('en-classic')),
    bench('ar-classic', run('ar-classic')),
  );
});
