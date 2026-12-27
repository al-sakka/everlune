/**
 * Scroll-world integration suite: every registered template × every sample, through the real
 * engine. Checks the choreography itself — what is on stage at every moment of the scroll — by
 * sampling the same pure motion model the stylesheet is compiled from.
 */
import {
  beatWindow,
  byComposition,
  createRenderPipeline,
  isVisibleAt,
  localTime,
  motionFor,
  scenesAt,
  type Composition,
  type RenderContext,
  type SceneLayer,
  type Timeline,
} from '@everlune/invitation-core';
import { InvitationView, planWorld, type ReactTemplate } from '@everlune/invitation-react';
import { SAMPLES } from '@everlune/fixtures';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { createEverluneTemplateRegistry } from '../src/index';

const registry = createEverluneTemplateRegistry();
const pipeline = createRenderPipeline({ registry, calendarUrl: (id) => `/i/${id}/calendar.ics` });
const templates = registry.list();
const COMPOSITIONS: readonly Composition[] = ['landscape', 'portrait'];

interface RenderedLayer {
  readonly scene: string;
  readonly id: string;
  readonly beat?: { index: number; count: number };
  readonly decor: boolean;
}

/** Layer instances in the markup, per scene (decorations flagged). */
const renderedLayers = (html: string): RenderedLayer[] => {
  const layers: RenderedLayer[] = [];
  const scenes = html.split(/(?=<section class="sw-scene")/).slice(1);
  for (const chunk of scenes) {
    const scene = /data-sw-scene="([^"]+)"/.exec(chunk)?.[1] ?? '';
    for (const match of chunk.matchAll(/<div class="sw-layer[^"]*" ([^>]*)>/g)) {
      const attrs = match[1] ?? '';
      const id = /data-sw-layer="([^"]+)"/.exec(attrs)?.[1] ?? '';
      const beat = /data-sw-beat="(\d+)\/(\d+)"/.exec(attrs);
      layers.push({
        scene,
        id,
        decor: attrs.includes('data-sw-decor'),
        ...(beat ? { beat: { index: Number(beat[1]), count: Number(beat[2]) } } : {}),
      });
    }
  }
  return layers;
};

const prepare = async (sampleId: string, templateId: string) => {
  const sample = SAMPLES.find((s) => s.id === sampleId);
  if (!sample) throw new Error(`unknown sample ${sampleId}`);
  const result = await pipeline.prepare(sample.invitation, {
    templateOverride: { id: templateId },
  });
  if (!result.ok) throw result.error;
  return result.value as { context: RenderContext; template: ReactTemplate };
};

/** Whether a rendered layer instance is on stage (entered, not left) at global progress `p`. */
const visibleAt = (
  layer: RenderedLayer,
  definition: SceneLayer,
  timeline: Timeline,
  p: number,
  composition: Composition,
): boolean => {
  const scene = timeline.scenes.find((s) => s.id === layer.scene);
  if (!scene) return false;
  if (definition.hide === composition) return false;
  const u = localTime(scene, timeline, p);
  const window =
    definition.beats && layer.beat
      ? beatWindow(definition.beats, layer.beat.index, layer.beat.count)
      : { from: 0, to: 1 };
  return isVisibleAt(definition, (u - window.from) / (window.to - window.from), composition);
};

describe.each(templates.map((t) => [t.id] as const))('scroll-world "%s"', (templateId) => {
  it('never drifts a layer that is unveiled by a clip, which would cut its edge off', async () => {
    const { template } = await prepare(SAMPLES[0]?.id ?? '', templateId);
    const cut = (template.world?.definition.scenes ?? []).flatMap((scene) =>
      scene.layers
        .filter((layer) =>
          COMPOSITIONS.some((composition) => {
            // The clip is the layer's resting box; an iris opens wider than it, so it is exempt.
            const preset = motionFor(layer.enter, composition)?.preset ?? '';
            const drift = layer.drift && byComposition(layer.drift)[composition];
            const moves =
              drift && [drift.x, drift.y, drift.zoom, drift.rotate].some((v) => v !== 0);
            return preset.startsWith('reveal-') && moves;
          }),
        )
        .map((layer) => `${scene.id}/${layer.id}`),
    );
    expect(cut).toEqual([]);
  });

  it('shows gallery photos one pair per scroll stop, whether or not a scene follows', async () => {
    const base = SAMPLES[0]?.invitation;
    const original = base?.sections ?? [];
    if (!base) throw new Error('no sample');
    const image = { width: 800, height: 1000, alt: 'A photo' };
    for (const followed of [true, false]) {
      for (let count = 1; count <= 7; count += 1) {
        const images = Array.from({ length: count }, (_, i) => ({ ...image, src: `/g${i}.jpg` }));
        const sections = original
          .filter(({ type }) => type !== 'gallery' && type !== 'rsvp' && type !== 'closing')
          .concat({ type: 'gallery', data: { images } })
          .concat(followed ? original.filter(({ type }) => type === 'closing') : []);
        const result = await pipeline.prepare(
          { ...base, sections },
          { templateOverride: { id: templateId } },
        );
        if (!result.ok) throw result.error;
        const { context, template } = result.value as Awaited<ReturnType<typeof prepare>>;
        const html = renderToStaticMarkup(<InvitationView context={context} template={template} />);
        const gallery = html.split('data-sw-scene="gallery"')[1]?.split('<section')[0] ?? '';
        COMPOSITIONS.forEach((composition, side) => {
          // Stops closer than 0.35 screens are one stop (WorldSnap).
          const stops = [...gallery.matchAll(/data-sw-at="([^"]+)"/g)]
            .map((match) => Number(match[1]?.split(' ')[side]))
            .concat(Number(/data-sw-rest="([^"]+)"/.exec(gallery)?.[1]))
            .concat(followed ? [] : Number(/--sw-screens:([\d.]+)/.exec(html)?.[1]) - 1)
            .sort((x, y) => x - y)
            .reduce<number[]>((all, t) => (t - (all.at(-1) ?? -1) < 0.35 ? all : [...all, t]), []);
          const what = `${String(count)} photos, ${composition}, followed: ${String(followed)}`;
          expect(stops, what).toHaveLength(Math.ceil(count / 2));
        });
      }
    }
  });

  describe.each(SAMPLES.map((s) => [s.id] as const))('sample "%s"', (sampleId) => {
    it('renders through the scroll-world engine with a coherent plan', async () => {
      const { context, template } = await prepare(sampleId, templateId);
      expect(template.world).toBeDefined();
      if (!template.world) return;
      const plan = planWorld(template.world, context);
      const html = renderToStaticMarkup(<InvitationView context={context} template={template} />);
      const rendered = new Set([...html.matchAll(/data-sw-scene="([^"]+)"/g)].map((m) => m[1]));
      // Every planned scene renders, and every resolved section is presented by one of them.
      expect([...rendered]).toEqual(plan.timeline.scenes.map((s) => s.id));
      const covered = new Set(plan.scenes.flatMap((s) => s.covers));
      for (const section of context.sections) expect(covered).toContain(section.type);
    });

    it('never shows an empty stage and ends fully composed', async () => {
      const { context, template } = await prepare(sampleId, templateId);
      if (!template.world) return;
      const { timeline } = planWorld(template.world, context);
      const html = renderToStaticMarkup(<InvitationView context={context} template={template} />);
      const layers = renderedLayers(html).filter((l) => !l.decor);
      const definitionOf = (layer: RenderedLayer) => {
        const def = timeline.scenes
          .find((s) => s.id === layer.scene)
          ?.definition.layers.find((l) => l.id === layer.id);
        if (!def) throw new Error(`layer ${layer.scene}/${layer.id} not in definition`);
        return def;
      };
      for (const composition of COMPOSITIONS) {
        const blank: number[] = [];
        for (let i = 0; i <= 400; i++) {
          const p = i / 400;
          const active = new Set(scenesAt(timeline, p).map((s) => s.id));
          const onStage = layers.some(
            (layer) =>
              active.has(layer.scene) &&
              visibleAt(layer, definitionOf(layer), timeline, p, composition),
          );
          if (!onStage) blank.push(p);
        }
        expect(blank, `${composition}: blank at progress ${blank.slice(0, 5).join(', ')}`).toEqual(
          [],
        );
        // The opening holds the h1 and must be composed before any scrolling happens.
        const opening = timeline.scenes[0];
        const h1Layer = layers.find((l) => l.scene === opening?.id && l.id.includes('names'));
        if (h1Layer) {
          expect(visibleAt(h1Layer, definitionOf(h1Layer), timeline, 0, composition)).toBe(true);
        }
        // At the end of the scroll, nothing in the final scene is left half-faded.
        const last = timeline.scenes[timeline.scenes.length - 1];
        for (const layer of layers.filter((l) => l.scene === last?.id)) {
          const def = definitionOf(layer);
          if (def.hide === composition || def.beats) continue;
          expect(visibleAt(layer, def, timeline, 1, composition), `${layer.id} at end`).toBe(true);
        }
      }
    });

    it('shows every content layer whole before a neighbouring scene covers it', async () => {
      // Scenes overlap by design and sequences flow through the hand-overs, but a layer that
      // only finishes arriving once the next scene is well on its way (or that leaves before
      // the previous scene has cleared) is never seen whole, and its keyboard rest point lands
      // mid-transition. Allowed: the first or last tenth of a hand-over.
      const { context, template } = await prepare(sampleId, templateId);
      if (!template.world) return;
      const { timeline } = planWorld(template.world, context);
      const html = renderToStaticMarkup(<InvitationView context={context} template={template} />);
      const covered: string[] = [];
      for (const layer of renderedLayers(html).filter((l) => !l.decor)) {
        const scene = timeline.scenes.find((s) => s.id === layer.scene);
        const def = scene?.definition.layers.find((l) => l.id === layer.id);
        if (!scene || !def) continue;
        const window =
          def.beats && layer.beat
            ? beatWindow(def.beats, layer.beat.index, layer.beat.count)
            : { from: 0, to: 1 };
        const inEnd = (scene.transitionIn?.overlap ?? 0) / scene.length;
        const outStart = 1 - (scene.transitionOut?.overlap ?? 0) / scene.length;
        const lo = inEnd * 0.9;
        const hi = outStart + (1 - outStart) * 0.1;
        for (const composition of COMPOSITIONS) {
          if (def.hide === composition) continue;
          const span = window.to - window.from;
          const shown = window.from + span * (motionFor(def.enter, composition)?.to ?? 0);
          const leaves = window.from + span * (motionFor(def.exit, composition)?.from ?? 1);
          if (Math.max(shown, lo) > Math.min(leaves, hi) + 1e-9) {
            const beat = layer.beat
              ? ` beat ${String(layer.beat.index + 1)}/${String(layer.beat.count)}`
              : '';
            covered.push(
              `${layer.scene}/${layer.id}${beat} ${composition}: whole ${shown.toFixed(2)}–${leaves.toFixed(2)}, clear ${lo.toFixed(2)}–${hi.toFixed(2)}`,
            );
          }
        }
      }
      expect(covered).toEqual([]);
    });

    it('keeps content layers inside the stage horizontally in both compositions', async () => {
      const { context, template } = await prepare(sampleId, templateId);
      if (!template.world) return;
      const { timeline } = planWorld(template.world, context);
      const html = renderToStaticMarkup(<InvitationView context={context} template={template} />);
      for (const layer of renderedLayers(html).filter((l) => !l.decor)) {
        const def = timeline.scenes
          .find((s) => s.id === layer.scene)
          ?.definition.layers.find((l) => l.id === layer.id);
        if (!def) continue;
        const boxes = byComposition(def.box);
        for (const composition of COMPOSITIONS) {
          if (def.hide === composition) continue;
          const box = boxes[composition];
          expect(
            box.x - box.w / 2,
            `${layer.scene}/${layer.id} ${composition}`,
          ).toBeGreaterThanOrEqual(0);
          expect(
            box.x + box.w / 2,
            `${layer.scene}/${layer.id} ${composition}`,
          ).toBeLessThanOrEqual(100);
        }
      }
    });
  });
});
