import { defineScrollWorld, templateManifestSchema } from '@everlune/invitation-core';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  defineReactTemplate,
  InvitationView,
  Layer,
  Photo,
  Plane,
  planWorld,
  Scene,
  SCROLL_WORLD_STYLESHEET_ID,
  validateReactTemplate,
  type TemplateWorld,
  type WorldSceneProps,
} from '../src/index';
import { invitation, manifest, prepare } from './helpers';

const definition = defineScrollWorld({
  id: 'test-world',
  version: '1.0.0',
  scenes: [
    {
      id: 'hero',
      length: 1,
      rest: 0,
      camera: { from: { zoom: 1 }, to: { zoom: 1.1 } },
      transition: { type: 'zoom', length: 0.5 },
      layers: [
        { id: 'names', box: { x: 50, y: 40, w: 80 } },
        {
          id: 'photo',
          box: {
            landscape: { x: 70, y: 50, w: 30, h: 60 },
            portrait: { x: 50, y: 30, w: 80, h: 40 },
          },
        },
      ],
    },
    {
      id: 'story',
      length: 0.5,
      perBeat: 1,
      transition: { type: 'pan', length: 0.4 },
      layers: [
        {
          id: 'page',
          box: { x: 50, y: 50, w: 50 },
          beats: { from: 0, to: 1 },
          enter: { preset: 'rise', from: 0, to: 0.3 },
          exit: { preset: 'drop', from: 0.7, to: 1 },
        },
      ],
    },
    {
      id: 'countdown',
      length: 1,
      layers: [
        {
          id: 'title',
          box: { x: 50, y: 50, w: 50 },
          enter: { preset: 'reveal-up', from: 0, to: 0.5 },
        },
      ],
    },
    {
      id: 'gallery',
      length: 1,
      layers: [{ id: 'img', box: { x: 50, y: 50, w: 50, h: 50 }, drift: { zoom: 0.1 } }],
    },
  ],
});

function Hero({ context, sections, scene }: WorldSceneProps) {
  return (
    <Scene scene={scene} className="set">
      <Plane scene={scene} depth="back">
        <Layer scene={scene} id="names" decor>
          decor
        </Layer>
      </Plane>
      <Plane scene={scene} depth="mid">
        <Layer scene={scene} id="names">
          <h1>{context.couple.partner1.name}</h1>
        </Layer>
        <Layer scene={scene} id="photo">
          <Photo image={sections.hero?.image} sizes="50vw" priority />
        </Layer>
      </Plane>
    </Scene>
  );
}

function Story({ sections, scene }: WorldSceneProps) {
  const paragraphs = sections.story?.paragraphs ?? [];
  return (
    <Scene scene={scene}>
      <Plane scene={scene} depth="screen">
        {paragraphs.map((p, i) => (
          <Layer key={i} scene={scene} id="page" beat={i}>
            <p>{p}</p>
          </Layer>
        ))}
      </Plane>
    </Scene>
  );
}

function Simple({ scene }: WorldSceneProps) {
  return (
    <Scene scene={scene} label={scene.scene.id}>
      <Plane scene={scene} depth="mid">
        <Layer scene={scene} id={scene.scene.id === 'gallery' ? 'img' : 'title'}>
          <Photo image={undefined} sizes="10vw" fallback="LO" />
        </Layer>
      </Plane>
    </Scene>
  );
}

const world: TemplateWorld = {
  definition,
  scenes: [
    { id: 'hero', covers: ['hero'], Component: Hero },
    {
      id: 'story',
      covers: ['story'],
      beats: (s) => s.story?.paragraphs.length ?? 0,
      Component: Story,
    },
    { id: 'countdown', covers: ['countdown'], Component: Simple },
    { id: 'gallery', covers: ['gallery'], Component: Simple },
  ],
};

const template = defineReactTemplate({
  Frame: ({ children }) => <main>{children}</main>,
  world,
});

const render = (input: unknown = invitation()) =>
  renderToStaticMarkup(<InvitationView context={prepare(input)} template={template} />);

describe('planWorld', () => {
  it('plays the scenes whose sections are present, in definition order, with data-driven beats', () => {
    const plan = planWorld(world, prepare(invitation()));
    expect(plan.timeline.scenes.map((s) => s.id)).toEqual(['hero', 'story', 'gallery']);
    expect(plan.timeline.scenes[1]?.beats).toBe(1);
  });

  it('is deterministic', () => {
    expect(planWorld(world, prepare(invitation()))).toEqual(
      planWorld(world, prepare(invitation())),
    );
  });

  it('always keeps an opening scene', () => {
    const empty: TemplateWorld = {
      definition,
      scenes: [{ id: 'countdown', covers: ['countdown'], Component: Simple }],
    };
    const plan = planWorld(empty, prepare(invitation({ sections: [] })));
    expect(plan.timeline.scenes.map((s) => s.id)).toEqual(['countdown']);
  });
});

describe('ScrollWorld rendering', () => {
  const html = render();

  it('renders the world inside the frame with the engine stylesheet hoisted once', () => {
    expect(html).toContain(`data-href="${SCROLL_WORLD_STYLESHEET_ID}"`);
    expect(html.match(/class="sw-world"/g)).toHaveLength(1);
    expect(html).toMatch(
      /<main><div class="sw-world" data-sw-world="test-world" data-sw-motion="full"/,
    );
    expect(html).toContain('--sw-screens:');
  });

  it('gives each scene its window, rest point and hand-over shots', () => {
    expect(html).toMatch(
      /<section class="sw-scene" data-sw-scene="hero" data-sw-rest="0" style="--sw-s:0%;--sw-e:/,
    );
    expect(html).toContain('data-sw-t="zoom-out"');
    expect(html).toContain('data-sw-t="zoom-in"');
    expect(html).toContain('data-sw-t="pan-in"');
    expect(html).toContain('<div class="sw-set set">');
  });

  it('only renders motion wrappers a layer uses', () => {
    expect(html).toContain('data-sw-layer="page" data-sw-beat="0/1"');
    expect(html).toContain(
      '<div class="sw-out" data-sw-kind="move"><div class="sw-in" data-sw-kind="move">',
    );
    expect(html).toContain('class="sw-drift"');
    // The opening has no entrances: it is fully composed at progress 0.
    const hero = html.slice(
      html.indexOf('data-sw-scene="hero"'),
      html.indexOf('data-sw-scene="story"'),
    );
    expect(hero).not.toContain('sw-in');
  });

  it('marks still planes and hides decoration from assistive technology', () => {
    expect(html).toContain('data-sw-plane="screen" data-sw-still=""');
    expect(html).toMatch(/data-sw-decor="" aria-hidden="true"/);
  });

  it('frames photos with focal points, priority for the opening and fallbacks when missing', () => {
    expect(html).toMatch(
      /<div class="sw-photo" data-sw-photo="image"><img [^>]*fetchPriority="high"/,
    );
    expect(html).toContain('data-sw-photo="fallback"');
    expect(html).toContain('<div data-sw-fallback="" aria-hidden="true">LO</div>');
  });

  it('omits a photo without image or fallback', () => {
    const out = render(invitation({ sections: [{ type: 'story', data: { paragraphs: ['x'] } }] }));
    expect(out).not.toContain('data-sw-photo');
  });

  it('switches to the static presentation when the invitation opts out of motion', () => {
    const out = render(invitation({ settings: { motion: 'none' } }));
    expect(out).toContain('data-sw-motion="static"');
  });

  it('emits only numbers, percentages, easing functions and clip shapes into style attributes', () => {
    const styles = [...html.matchAll(/style="([^"]*)"/g)].map((m) => m[1] ?? '');
    for (const style of styles.filter((s) => s.includes('--sw-'))) {
      for (const declaration of style.split(';').filter(Boolean)) {
        const [name, value] = declaration.split(/:(.*)/s);
        if (!name?.startsWith('--sw-')) continue;
        expect(value).toMatch(
          /^(-?[\d.]+%?|auto|none|linear|cubic-bezier\([\d., -]+\)|(inset|circle)\([^"<>{};]*\))$/,
        );
      }
    }
  });

  it('throws for a layer missing from the definition', () => {
    const broken = defineReactTemplate({
      Frame: ({ children }) => <main>{children}</main>,
      world: {
        definition,
        scenes: [
          {
            id: 'hero',
            covers: ['hero'],
            Component: ({ scene }) => (
              <Scene scene={scene}>
                <Layer scene={scene} id="nope" />
              </Scene>
            ),
          },
        ],
      },
    });
    expect(() =>
      renderToStaticMarkup(<InvitationView context={prepare(invitation())} template={broken} />),
    ).toThrow(/Layer "nope"/);
  });
});

describe('validateReactTemplate with a world', () => {
  const parsed = templateManifestSchema.parse(manifest);

  it('accepts scenes that cover every manifest section', () => {
    expect(() => {
      validateReactTemplate(parsed, template);
    }).not.toThrow();
  });

  it('reports uncovered sections, unknown scenes and duplicates', () => {
    const bad = defineReactTemplate({
      Frame: ({ children }) => <main>{children}</main>,
      world: {
        definition,
        scenes: [
          { id: 'hero', covers: ['hero'], Component: Simple },
          { id: 'hero', covers: ['schedule'], Component: Simple },
          { id: 'missing', covers: [], Component: Simple },
        ],
      },
    });
    expect(() => {
      validateReactTemplate(parsed, bad);
    }).toThrow(
      /registered twice[\s\S]*not in sections.order[\s\S]*"missing" is not defined[\s\S]*"countdown" is not covered/,
    );
  });
});
