'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import styles from './PreviewStudio.module.css';

interface Option {
  readonly id: string;
  readonly name?: string;
  readonly label?: string;
  readonly locale?: string;
}

interface StudioProps {
  readonly templates: readonly Option[];
  readonly samples: readonly Option[];
}

const DEVICES = {
  desktop: { width: 1440, height: 900, label: 'Desktop 1440×900' },
  laptop: { width: 1280, height: 720, label: 'Laptop 1280×720' },
  phone: { width: 390, height: 844, label: 'Phone 390×844' },
  small: { width: 360, height: 640, label: 'Small phone 360×640' },
} as const;
type Device = keyof typeof DEVICES;

interface SceneInfo {
  readonly id: string;
  readonly rest: number;
}

interface Hud {
  readonly progress: number;
  readonly screens: number;
  readonly active: readonly string[];
  readonly composition: string;
  readonly mode: string;
  readonly scenes: readonly SceneInfo[];
}

const OUTLINE_CSS = `
.sw-layer{outline:1px dashed rgba(220,40,120,.75);outline-offset:-1px}
.sw-layer[data-sw-decor]{outline-color:rgba(40,120,220,.6)}
.sw-layer::after{content:attr(data-sw-layer) " " attr(data-sw-beat);position:absolute;inset-block-start:0;inset-inline-start:0;font:10px/1.4 monospace;background:rgba(220,40,120,.85);color:#fff;padding:0 3px;pointer-events:none;z-index:10}
`;

/** Swaps an `en-…` sample for its `ar-…` counterpart (and back) when one exists. */
const counterpart = (samples: readonly Option[], id: string, locale: string) => {
  const base = id.replace(/^(en|ar)-/, '');
  return samples.find((s) => s.locale === locale && s.id.replace(/^(en|ar)-/, '') === base)?.id;
};

export function PreviewStudio({ templates, samples }: StudioProps) {
  const [template, setTemplate] = useState(templates[0]?.id ?? '');
  const [sample, setSample] = useState(samples[0]?.id ?? '');
  const [device, setDevice] = useState<Device>('desktop');
  const [reduced, setReduced] = useState(false);
  const [outline, setOutline] = useState(false);
  const [hud, setHud] = useState<Hud | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const size = DEVICES[device];
  const locale = samples.find((s) => s.id === sample)?.locale ?? 'en';

  const read = useCallback(() => {
    const win = frame.current?.contentWindow;
    const doc = frame.current?.contentDocument;
    const world = doc?.querySelector<HTMLElement>('.sw-world');
    const stage = world?.querySelector<HTMLElement>('.sw-stage');
    if (!win || !world || !stage) return;
    const screens = Number(win.getComputedStyle(world).getPropertyValue('--sw-screens')) - 1;
    const top = world.getBoundingClientRect().top + win.scrollY;
    const position = (win.scrollY - top) / stage.clientHeight;
    const progress = Math.min(1, Math.max(0, position / screens));
    const scenes = [...world.querySelectorAll<HTMLElement>('[data-sw-scene]')].map((el) => {
      const start = parseFloat(el.style.getPropertyValue('--sw-s')) / 100;
      const end = parseFloat(el.style.getPropertyValue('--sw-e')) / 100;
      return {
        id: el.dataset['swScene'] ?? '',
        rest: Number(el.dataset['swRest']),
        live: progress >= start && progress <= end,
      };
    });
    setHud({
      progress,
      screens,
      active: scenes.filter((s) => s.live).map((s) => s.id),
      composition: stage.clientWidth / stage.clientHeight < 0.8 ? 'portrait' : 'landscape',
      mode: win.getComputedStyle(stage).position === 'sticky' ? 'cinematic' : 'static',
      scenes,
    });
  }, []);

  const attach = useCallback(() => {
    const win = frame.current?.contentWindow;
    const doc = frame.current?.contentDocument;
    if (!win || !doc) return;
    win.addEventListener('scroll', read, { passive: true });
    win.addEventListener('resize', read);
    let style = doc.getElementById('studio-outline');
    if (!style) {
      style = doc.createElement('style');
      style.id = 'studio-outline';
      doc.head.append(style);
    }
    style.textContent = outline ? OUTLINE_CSS : '';
    read();
  }, [outline, read]);

  useEffect(() => {
    attach();
  }, [attach]);

  const jump = (screens: number) => {
    const win = frame.current?.contentWindow;
    const doc = frame.current?.contentDocument;
    const world = doc?.querySelector<HTMLElement>('.sw-world');
    const stage = world?.querySelector<HTMLElement>('.sw-stage');
    if (!win || !world || !stage) return;
    const top = world.getBoundingClientRect().top + win.scrollY;
    win.scrollTo({ top: top + screens * stage.clientHeight, behavior: 'instant' });
  };

  const scrub = (progress: number) => {
    if (hud) jump(progress * hud.screens);
  };

  // "Static presentation" reloads the frame and switches the world to its static mode.
  const src = `/preview/${template}/${sample}`;

  return (
    <div className={styles['studio']}>
      <header className={styles['bar']}>
        <h1 className={styles['title']}>Scroll-world studio</h1>
        <label>
          Template{' '}
          <select
            value={template}
            onChange={(e) => {
              setTemplate(e.target.value);
            }}
          >
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Sample{' '}
          <select
            value={sample}
            onChange={(e) => {
              setSample(e.target.value);
            }}
          >
            {samples.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label} ({s.locale})
              </option>
            ))}
          </select>
        </label>
        <div className={styles['group']} role="group" aria-label="Language">
          {(['en', 'ar'] as const).map((l) => {
            const target = l === locale ? sample : counterpart(samples, sample, l);
            return (
              <button
                key={l}
                type="button"
                aria-pressed={l === locale}
                disabled={!target}
                onClick={() => {
                  if (target) setSample(target);
                }}
              >
                {l === 'en' ? 'English' : 'العربية'}
              </button>
            );
          })}
        </div>
        <label>
          Device{' '}
          <select
            value={device}
            onChange={(e) => {
              setDevice(e.target.value as Device);
            }}
          >
            {Object.entries(DEVICES).map(([id, d]) => (
              <option key={id} value={id}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={outline}
            onChange={(e) => {
              setOutline(e.target.checked);
            }}
          />{' '}
          Outline layers
        </label>
        <label>
          <input
            type="checkbox"
            checked={reduced}
            onChange={(e) => {
              setReduced(e.target.checked);
            }}
          />{' '}
          Static presentation
        </label>
        <a href={src} target="_blank" rel="noreferrer">
          Open page
        </a>
      </header>

      <main className={styles['body']}>
        {/* Focusable, so the keyboard can scroll a frame larger than the window. */}
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
        <div className={styles['viewport']} role="region" aria-label="Preview" tabIndex={0}>
          <div
            className={styles['device']}
            style={{
              width: size.width,
              height: size.height,
              transform: `scale(var(--fit, 1))`,
              ['--w' as string]: size.width,
              ['--h' as string]: size.height,
            }}
          >
            <iframe
              key={`${src}-${String(reduced)}`}
              ref={frame}
              title="Invitation preview"
              src={src}
              width={size.width}
              height={size.height}
              onLoad={() => {
                if (reduced) {
                  const doc = frame.current?.contentDocument;
                  doc?.querySelector('.sw-world')?.setAttribute('data-sw-motion', 'static');
                }
                attach();
              }}
            />
          </div>
        </div>

        <aside className={styles['hud']} aria-live="off">
          {hud ? (
            <>
              <p>
                <strong>{(hud.progress * 100).toFixed(1)}%</strong> of {hud.screens.toFixed(2)}{' '}
                screens · {hud.mode} · {hud.composition}
              </p>
              <input
                type="range"
                min={0}
                max={1000}
                value={Math.round(hud.progress * 1000)}
                onChange={(e) => {
                  scrub(Number(e.target.value) / 1000);
                }}
                aria-label="Scrub timeline"
                className={styles['scrub']}
              />
              <ol className={styles['scenes']}>
                {hud.scenes.map((scene) => (
                  <li key={scene.id}>
                    <button
                      type="button"
                      onClick={() => {
                        jump(scene.rest);
                      }}
                      aria-current={hud.active.includes(scene.id) ? 'step' : undefined}
                    >
                      {scene.id}
                    </button>
                    <span>rest @ {scene.rest.toFixed(2)}</span>
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <p>Loading…</p>
          )}
        </aside>
      </main>
    </div>
  );
}
