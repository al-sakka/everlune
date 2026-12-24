/**
 * Proves the extensibility contract: a brand-new template — manifest + React implementation —
 * can be registered next to the built-in ones and rendered through the unchanged engine.
 * Everything below lives in this test file; no engine, adapter or app code is touched.
 */
import { SAMPLES } from '@everlune/fixtures';
import {
  createRenderPipeline,
  createTemplateRegistry,
  type TemplateManifestInput,
} from '@everlune/invitation-core';
import {
  defineReactTemplate,
  InvitationView,
  Message,
  validateReactTemplate,
  type ReactTemplate,
} from '@everlune/invitation-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TEMPLATE_ENTRIES } from '../src/index';
import { CoupleNames } from '../src/shared';

const postcardManifest: TemplateManifestInput = {
  id: 'postcard',
  version: '1.0.0',
  name: { en: 'Postcard', ar: 'بطاقة بريدية' },
  description: { en: 'A single-card invitation.', ar: 'دعوة في بطاقة واحدة.' },
  previewImage: {
    src: '/templates/postcard/preview.jpg',
    width: 1200,
    height: 900,
    alt: 'Postcard preview',
  },
  supportedLocales: ['en', 'ar'],
  sections: { order: ['hero', 'details', 'rsvp'], required: ['hero', 'details'] },
  theme: {
    defaults: { colors: { background: '#fdfbf7', accent: '#8c4a2f' } },
    customizable: ['colors.accent'],
  },
  messages: { en: { 'template.stamp': 'Par avion' }, ar: { 'template.stamp': 'بريد جوي' } },
};

const postcard = defineReactTemplate({
  Frame: ({ children, context }) => (
    <main data-postcard="">
      <p>
        <Message context={context} id="template.stamp" />
      </p>
      {children}
    </main>
  ),
  sections: {
    hero: ({ context }) => (
      <h1>
        <CoupleNames context={context} />
      </h1>
    ),
    details: ({ section, context }) => (
      <section>
        <h2>{section.title}</h2>
        <time dateTime={context.event.isoDate}>{context.event.dateLong}</time> · {section.timeLabel}
      </section>
    ),
    rsvp: ({ section }) => (
      <section>
        <h2>{section.title}</h2>
        {section.action.kind === 'form' ? (
          <button type="button">{section.action.label}</button>
        ) : (
          <a href={section.action.href}>{section.action.label}</a>
        )}
      </section>
    ),
  },
});

const createRegistryWithPostcard = () => {
  const registry = createTemplateRegistry<ReactTemplate>({
    validateImplementation: validateReactTemplate,
  });
  for (const entry of TEMPLATE_ENTRIES) registry.register(entry);
  registry.register({ manifest: postcardManifest, load: () => Promise.resolve(postcard) });
  return registry;
};

describe('adding a new template', () => {
  it('registers next to the built-in templates', () => {
    const ids = createRegistryWithPostcard()
      .list()
      .map((t) => t.id);
    expect(ids).toContain('postcard');
    expect(ids.length).toBe(TEMPLATE_ENTRIES.length + 1);
  });

  it.each(['en-classic', 'ar-classic', 'en-minimal'])(
    'renders %s through the unchanged pipeline',
    async (sampleId) => {
      const sample = SAMPLES.find((s) => s.id === sampleId);
      const pipeline = createRenderPipeline({ registry: createRegistryWithPostcard() });
      const result = await pipeline.prepare(sample?.invitation, {
        templateOverride: { id: 'postcard' },
      });
      if (!result.ok) throw result.error;

      const { context, template } = result.value;
      // Unsupported sections are dropped; the required `details` section is added when missing.
      expect(context.sections.map((s) => s.type)).toEqual(
        sampleId === 'en-minimal' ? ['hero', 'details'] : ['hero', 'details', 'rsvp'],
      );
      const html = renderToStaticMarkup(<InvitationView context={context} template={template} />);
      expect(html).toContain('data-template="postcard"');
      expect(html).toContain(context.locale.code === 'ar' ? 'بريد جوي' : 'Par avion');
      expect(html).toContain(`dir="${context.document.dir}"`);
    },
  );

  it('fails loudly when the implementation does not match the manifest', async () => {
    const registry = createTemplateRegistry<ReactTemplate>({
      validateImplementation: validateReactTemplate,
    });
    const manifest = registry.register({
      manifest: { ...postcardManifest, id: 'broken-postcard' },
      load: () =>
        Promise.resolve({ Frame: postcard.Frame, sections: { hero: postcard.sections.hero } }),
    });
    await expect(registry.load(manifest)).rejects.toMatchObject({ code: 'TEMPLATE_LOAD_FAILED' });
  });
});
