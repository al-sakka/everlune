import { templateManifestSchema } from '@everlune/invitation-core';
import type React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  Countdown,
  countdownLabels,
  defineReactTemplate,
  InvitationImage,
  InvitationView,
  Message,
  Paragraphs,
  validateReactTemplate,
} from '../src/index';
import { invitation, manifest, prepare } from './helpers';

const template = defineReactTemplate({
  Frame: ({ children, context }) => <main data-frame={context.template.id}>{children}</main>,
  sections: {
    hero: ({ section, context }) => (
      <header>
        <h1>
          <Message
            context={context}
            id="couple.names"
            values={{
              partner1: context.couple.partner1.name,
              partner2: context.couple.partner2.name,
            }}
          />
        </h1>
        {section.image && <InvitationImage image={section.image} sizes="100vw" priority />}
      </header>
    ),
    countdown: ({ section }) => <section data-section="countdown">{section.title}</section>,
    story: ({ section }) => (
      <section data-section="story">
        {section.paragraphs.map((p, i) => (
          <Paragraphs key={i} text={p} />
        ))}
      </section>
    ),
    gallery: ({ section }) => (
      <section data-section="gallery">
        {section.images.map((image) => (
          <InvitationImage key={image.src} image={image} sizes="50vw" />
        ))}
      </section>
    ),
  },
});

/** React 19 hoists resource hints (e.g. image preloads) ahead of the markup; split them off. */
const render = (node: React.ReactNode) => {
  const markup = renderToStaticMarkup(node);
  const start = markup.indexOf('<div class="root"');
  return { hints: markup.slice(0, start), html: markup.slice(start) };
};

describe('InvitationView', () => {
  const { html, hints } = render(
    <InvitationView context={prepare(invitation())} template={template} />,
  );

  it('sets language, direction, theme variables and switches on the root', () => {
    expect(html).toMatch(
      /^<div class="root" lang="en" dir="ltr" style="--el-color-background:#ffffff;/,
    );
    expect(html).toContain('data-template="adapter-test"');
    expect(html).toContain('data-motion="full"');
    expect(html).toContain('data-ornament="subtle"');
  });

  it('renders sections in the order resolved by the engine inside the frame', () => {
    const order = [...html.matchAll(/<(header|section data-section="(\w+)")/g)].map(
      (m) => m[2] ?? 'hero',
    );
    expect(order).toEqual(['hero', 'story', 'gallery']);
    expect(html).toContain('<main data-frame="adapter-test">');
  });

  it('escapes user content and isolates interpolated values', () => {
    expect(html).not.toContain('<script>');
    expect(html).toContain(
      '<bdi>Layla &lt;script&gt;alert(1)&lt;/script&gt;</bdi> &amp; <bdi>Omar</bdi>',
    );
  });

  it('renders multi-line text as paragraphs with automatic direction', () => {
    expect(html).toContain(
      '<p dir="auto">First line<br/>second line</p><p dir="auto">New paragraph</p>',
    );
  });

  it('emits a high-priority preload hint for the hero image only', () => {
    expect(hints).toBe('<link rel="preload" as="image" href="/hero.jpg" fetchPriority="high"/>');
  });

  it('prioritises the hero image and lazy-loads the rest, always with dimensions', () => {
    expect(html).toContain(
      '<img src="/hero.jpg" width="2400" height="1600" alt="The couple" loading="eager" fetchPriority="high" decoding="auto"',
    );
    expect(html).toContain(
      '<img src="/g.jpg" width="800" height="600" alt="" loading="lazy" fetchPriority="auto" decoding="async"',
    );
  });

  it('applies RTL for Arabic invitations', () => {
    const { html: ar } = render(
      <InvitationView
        context={prepare(
          invitation({
            locale: 'ar',
            couple: { partner1: { fullName: 'ليلى' }, partner2: { fullName: 'Omar' } },
          }),
        )}
        template={template}
      />,
    );
    expect(ar).toMatch(/^<div class="root" lang="ar" dir="rtl"/);
    expect(ar).toContain('<bdi>ليلى</bdi> و<bdi>Omar</bdi>');
  });

  it('is deterministic', () => {
    const again = render(<InvitationView context={prepare(invitation())} template={template} />);
    expect(again.html).toBe(html);
  });
});

describe('InvitationView stylesheet', () => {
  const styled = defineReactTemplate({
    ...template,
    stylesheet: { id: 'test-template-1a2b', css: '.x{color:red}' },
  });

  it('emits the template stylesheet once, as a hoistable <style> outside the root', () => {
    const context = prepare(invitation());
    const { hints, html } = render(
      <>
        <InvitationView context={context} template={styled} />
        <InvitationView context={context} template={styled} />
      </>,
    );
    const styleTags = [...hints.matchAll(/<style[^>]*>([^<]*)<\/style>/g)];
    expect(styleTags).toHaveLength(1);
    expect(styleTags[0]?.[0]).toContain('data-href="test-template-1a2b"');
    expect(styleTags[0]?.[0]).toContain('data-precedence="everlune-template"');
    expect(styleTags[0]?.[1]).toBe('.x{color:red}');
    expect(html).not.toContain('<style');
  });

  it('emits no <style> for templates without a stylesheet', () => {
    const context = prepare(invitation());
    expect(
      renderToStaticMarkup(<InvitationView context={context} template={template} />),
    ).not.toContain('<style');
  });
});

describe('Countdown (server render)', () => {
  it('renders hydration-safe placeholders without reading the clock', () => {
    const context = prepare(invitation());
    const html = renderToStaticMarkup(
      <Countdown
        targetEpochMs={context.event.startsAt}
        intlLocale={context.locale.intlLocale}
        showSeconds={false}
        labels={countdownLabels(context)}
      />,
    );
    expect(html).toBe(
      '<div role="timer" aria-label="Time remaining until the wedding">' +
        '<div><span>–</span><span>Days</span></div><div><span>–</span><span>Hours</span></div><div><span>–</span><span>Minutes</span></div></div>',
    );
  });
});

describe('validateReactTemplate', () => {
  const parsed = templateManifestSchema.parse(manifest);

  it('accepts a matching implementation', () => {
    expect(() => {
      validateReactTemplate(parsed, template);
    }).not.toThrow();
  });

  it('lists missing and undeclared section components', () => {
    const broken = {
      Frame: template.Frame,
      sections: { hero: template.sections.hero, rsvp: () => null },
    };
    expect(() => {
      validateReactTemplate(parsed, broken);
    }).toThrow(
      /section "countdown" is declared in the manifest but has no component[\s\S]*section "rsvp" has a component but is not declared/,
    );
  });

  it('rejects stylesheets that could break out of <style> or collide by id', () => {
    const withStylesheet = (id: string, css: string) => ({ ...template, stylesheet: { id, css } });
    expect(() => {
      validateReactTemplate(parsed, withStylesheet('ok-id-1', 'a{}</STYLE><script>x</script>'));
    }).toThrow(/must not contain "<\/style"/);
    expect(() => {
      validateReactTemplate(parsed, withStylesheet('Bad Id', 'a{}'));
    }).toThrow(/stylesheet.id "Bad Id"/);
    expect(() => {
      validateReactTemplate(parsed, withStylesheet('fine-id.v2', 'a{}'));
    }).not.toThrow();
  });
});
