/**
 * Template conformance suite. Runs automatically against every registered template, so a new
 * template is covered the moment it is added to the registry.
 */
import { createRenderPipeline, type RenderContext } from '@everlune/invitation-core';
import { InvitationView, type ReactTemplate } from '@everlune/invitation-react';
import { SAMPLES } from '@everlune/fixtures';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { createEverluneTemplateRegistry } from '../src/index';

const registry = createEverluneTemplateRegistry();
const pipeline = createRenderPipeline({ registry, calendarUrl: (id) => `/i/${id}/calendar.ics` });
const templates = registry.list();

const render = async (sampleId: string, templateId: string) => {
  const sample = SAMPLES.find((s) => s.id === sampleId);
  if (!sample) throw new Error(`unknown sample ${sampleId}`);
  const result = await pipeline.prepare(sample.invitation, {
    templateOverride: { id: templateId },
  });
  if (!result.ok) throw result.error;
  const { context, template } = result.value;
  return {
    context,
    html: renderToStaticMarkup(<InvitationView context={context} template={template} />),
  };
};

const count = (html: string, pattern: RegExp) => [...html.matchAll(pattern)].length;

describe.each(templates.map((t) => [t.id, t] as const))('template "%s"', (templateId, summary) => {
  it('loads an implementation that satisfies its manifest', async () => {
    const resolved = registry.resolve(templateId);
    if (!resolved.ok) throw resolved.error;
    const implementation: ReactTemplate = await registry.load(resolved.value);
    expect(typeof implementation.Frame).toBe('function');
  });

  it('supports both launch locales', () => {
    expect([...summary.supportedLocales].sort()).toEqual(['ar', 'en']);
  });

  it('has a preview image with alt text and dimensions', () => {
    expect(summary.previewImage.alt.length).toBeGreaterThan(0);
    expect(summary.previewImage.width).toBeGreaterThan(0);
  });

  it('offers gift ideas once when the couple offers them, with or without replies', async () => {
    const withGifts = createRenderPipeline({ registry, giftsUrl: (id) => `/i/${id}/gifts` });
    const sample = SAMPLES.find((s) => s.id === 'en-classic');
    if (!sample) throw new Error('unknown sample');
    const { sections = [] } = sample.invitation;
    const links = async (overrides: object) => {
      const result = await withGifts.prepare(
        { ...sample.invitation, ...overrides },
        { templateOverride: { id: templateId } },
      );
      if (!result.ok) throw result.error;
      const { context, template } = result.value;
      const html = renderToStaticMarkup(<InvitationView context={context} template={template} />);
      return count(html, /<\/svg>Gift ideas<\/button>/g);
    };
    const gifts = { home: { interests: ['kitchen'] } };
    expect(await links({ gifts })).toBe(1);
    expect(await links({ gifts, sections: sections.filter((s) => s.type !== 'rsvp') })).toBe(1);
    expect(await links({})).toBe(0);
  });

  describe.each(SAMPLES.map((s) => [s.id] as const))('with sample "%s"', (sampleId) => {
    let output: { context: RenderContext; html: string };

    it('renders deterministically', async () => {
      output = await render(sampleId, templateId);
      const again = await render(sampleId, templateId);
      expect(again.html).toBe(output.html);
    });

    it("ships its own stylesheet exactly once and no other template's", () => {
      // React merges styles of one precedence into a single element with space-separated ids.
      const ids = [...output.html.matchAll(/<style[^>]*data-href="([^"]+)"/g)].flatMap((m) =>
        (m[1] ?? '').split(' '),
      );
      const own = ids.filter((id) => !id.startsWith('everlune-scroll-world-'));
      expect(own).toHaveLength(1);
      expect(own[0]).toMatch(new RegExp(`^everlune-${templateId}-[0-9a-f]{10}$`));
      // Scroll-world templates also carry the engine stylesheet, once.
      expect(ids.length - own.length).toBeLessThanOrEqual(1);
    });

    it('sets document language and direction on the root', () => {
      const { context, html } = output;
      expect(html).toContain(`lang="${context.document.lang}" dir="${context.document.dir}"`);
    });

    it('has exactly one <main> landmark and one <h1>', () => {
      expect(count(output.html, /<main[\s>]/g)).toBe(1);
      expect(count(output.html, /<h1[\s>]/g)).toBe(1);
    });

    it('renders every resolved section', () => {
      // Each section renders a top-level element; spot-check via the section titles.
      for (const section of output.context.sections) {
        if (section.type === 'hero' || section.type === 'closing') continue;
        const escaped = section.title
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
        expect(output.html, `${section.type} title`).toContain(escaped);
      }
    });

    it('gives every image dimensions and alt, and prioritises at most one', () => {
      const images = [...output.html.matchAll(/<img [^>]*>/g)].map((m) => m[0]);
      for (const img of images) {
        expect(img).toMatch(/ width="\d+"/);
        expect(img).toMatch(/ height="\d+"/);
        expect(img).toMatch(/ alt="/);
      }
      expect(
        images.filter((img) => img.includes('fetchPriority="high"')).length,
      ).toBeLessThanOrEqual(1);
    });

    it('never emits inline event handlers or javascript: URLs', () => {
      expect(output.html).not.toMatch(/\son[a-z]+=/i);
      expect(output.html).not.toMatch(/javascript:/i);
    });

    it('opens external links safely', () => {
      for (const [link] of output.html.matchAll(/<a [^>]*target="_blank"[^>]*>/g)) {
        expect(link).toContain('rel="noopener noreferrer"');
      }
    });
  });
});

describe('registry', () => {
  it('registers every template with a unique id', () => {
    const ids = templates.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThan(0);
  });
});
