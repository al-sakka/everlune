'use client';

import { type PointerEvent, useEffect, useRef, useState } from 'react';
import editor from '@/components/editor/Editor.module.css';
import { useSay } from '@/components/language/LanguageProvider';
import { type Ink, INK_BOX, INK_LIMITS } from '@/lib/invite/ink';
import styles from './Invite.module.css';
import { strokeInk } from './stroke-ink';

/** Pen width (tenths of a unit): full when slow, thin when fast. */
const WIDEST = 90;
const THINNEST = 36;

const bounded = (value: number, max: number) => Math.round(Math.min(max, Math.max(0, value)));

/** Somewhere to sign with a finger, a pen or the mouse. */
export function SignaturePad({
  saving,
  onSave,
  onCancel,
}: {
  readonly saving: boolean;
  readonly onSave: (ink: Ink) => void;
  readonly onCancel: () => void;
}) {
  const say = useSay();
  const pad = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<number[][]>([]);
  const pen = useRef<{ id: number; x: number; y: number; time: number; width: number } | null>(
    null,
  );
  const [signed, setSigned] = useState(false);

  useEffect(() => {
    // The button that opened it is gone: keyboards and screen readers carry on from here.
    pad.current?.focus({ preventScroll: true });
    canvas.current?.scrollIntoView({ block: 'nearest' });
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) onCancel();
    };
    const box = pad.current;
    box?.addEventListener('keydown', onKey);
    return () => {
      box?.removeEventListener('keydown', onKey);
    };
  }, [saving, onCancel]);

  const redraw = () => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, INK_BOX.width, INK_BOX.height);
    ctx.strokeStyle = getComputedStyle(ctx.canvas).color;
    strokeInk(ctx, strokes.current);
  };

  const at = (event: PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return {
      x: bounded(((event.clientX - box.left) / box.width) * INK_BOX.width, INK_BOX.width),
      y: bounded(((event.clientY - box.top) / box.height) * INK_BOX.height, INK_BOX.height),
    };
  };

  const start = (event: PointerEvent<HTMLCanvasElement>) => {
    if (pen.current || !event.isPrimary || event.button !== 0) return;
    if (strokes.current.length >= INK_LIMITS.strokes) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const { x, y } = at(event);
    pen.current = { id: event.pointerId, x, y, time: event.timeStamp, width: 66 };
    strokes.current.push([x, y, 66]);
    setSigned(true);
    redraw();
  };

  const move = (event: PointerEvent<HTMLCanvasElement>) => {
    const last = pen.current;
    const stroke = strokes.current.at(-1);
    if (last?.id !== event.pointerId || !stroke) return;
    const { x, y } = at(event);
    const distance = Math.hypot(x - last.x, y - last.y);
    if (distance < 5) return;
    const used = strokes.current.reduce((sum, points) => sum + points.length / 3, 0);
    if (used >= INK_LIMITS.points) return;
    const speed = distance / Math.max(1, event.timeStamp - last.time);
    const wanted = Math.max(THINNEST, WIDEST - speed * 22);
    // Eased, so the line swells and thins as ink does.
    const width = Math.round(last.width * 0.7 + wanted * 0.3);
    pen.current = { id: last.id, x, y, time: event.timeStamp, width };
    stroke.push(x, y, width);
    redraw();
  };

  const lift = (event: PointerEvent<HTMLCanvasElement>) => {
    if (pen.current?.id === event.pointerId) pen.current = null;
  };

  return (
    <div
      ref={pad}
      className={styles['pad']}
      role="group"
      aria-label={say({
        en: 'Draw your signature with a finger, a pen or a mouse, or cancel to keep the current one',
        ar: 'ارسم توقيعك بإصبعك أو بالقلم أو بالفأرة. للاحتفاظ بالتوقيع الحالي، اختر «إلغاء».',
      })}
      tabIndex={-1}
    >
      <div
        role="img"
        aria-label={
          signed
            ? say({ en: 'Your signature, as drawn', ar: 'توقيعك كما رسمته' })
            : say({ en: 'Empty space for your signature', ar: 'مساحة فارغة لتوقيعك' })
        }
      >
        <canvas
          ref={canvas}
          className={styles['padCanvas']}
          width={INK_BOX.width}
          height={INK_BOX.height}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={lift}
          onPointerCancel={lift}
        />
      </div>
      {!signed && (
        <p className={styles['padHint']} aria-hidden="true">
          {say({ en: 'Sign here with your finger or mouse', ar: 'وقّع هنا بإصبعك أو بالفأرة' })}
        </p>
      )}
      <div className={styles['actions']}>
        <button
          type="button"
          className={editor['primary']}
          disabled={!signed}
          aria-disabled={saving}
          onClick={() => {
            onSave(strokes.current.map((stroke) => [...stroke]));
          }}
        >
          {saving
            ? say({ en: 'Saving…', ar: 'جارٍ الحفظ…' })
            : say({ en: 'Use this signature', ar: 'استخدم هذا التوقيع' })}
        </button>
        <button
          type="button"
          className={editor['secondary']}
          disabled={!signed || saving}
          onClick={() => {
            strokes.current = [];
            pen.current = null;
            setSigned(false);
            redraw();
            pad.current?.focus({ preventScroll: true });
          }}
        >
          {say({ en: 'Clear', ar: 'امسح' })}
        </button>
        <button type="button" className={editor['textButton']} disabled={saving} onClick={onCancel}>
          {say({ en: 'Cancel', ar: 'إلغاء' })}
        </button>
      </div>
    </div>
  );
}
