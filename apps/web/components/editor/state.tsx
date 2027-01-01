'use client';

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { saveDraftAction } from '@/app/(site)/create/actions';
import { todayIn } from '@/lib/editor/dates';
import { type Draft, portraitSource, withoutPhotos } from '@/lib/editor/draft';
import type { Words } from '@/lib/language';
import { type NameRules, withLockedNames } from '@/lib/editor/edit-rules';
import { validateDraft, type FieldErrors } from '@/lib/editor/validate';
import type { PortraitResult } from '@/lib/server/portrait';

/**
 * Editor state: the draft, field updates by path, autosave and which errors to show.
 *
 * Errors are computed live from the engine schema but only shown for fields the customer
 * has left (blur), on steps they tried to leave with "Continue", or after a publish attempt,
 * so nobody is scolded for fields they have not reached yet.
 */

export type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'error';

interface EditorContextValue {
  readonly id: string;
  readonly draft: Draft;
  readonly update: (path: string, value: unknown) => void;
  readonly replace: (recipe: (draft: Draft) => void) => void;
  readonly errors: FieldErrors;
  /** The error to show for a field now, if any. */
  readonly visibleError: (field: string) => Words | undefined;
  readonly touch: (field: string) => void;
  readonly reveal: (fields: readonly string[]) => void;
  readonly revealAll: () => void;
  readonly status: SaveStatus;
  /** Saves now (if needed) and resolves when the server has the latest draft. */
  readonly flush: () => Promise<boolean>;
  /** The published invitation's childhood portrait, while it concerns the photos in the draft. */
  readonly portrait: PortraitResult | null;
  /** What publishing said about the portrait: a pending one is painted from here on. */
  readonly followPortrait: (result: PortraitResult) => void;
  /** Until when the names can change; null without limits. */
  readonly nameRules: NameRules | null;
}

const EditorContext = createContext<EditorContextValue | null>(null);

export const useEditor = (): EditorContextValue => {
  const value = useContext(EditorContext);
  if (!value) throw new Error('useEditor outside <EditorProvider>');
  return value;
};

/** Immutable set by dotted path (`story.milestones.1.title`). */
const setIn = (target: unknown, parts: readonly string[], value: unknown): unknown => {
  const [head, ...rest] = parts;
  if (head === undefined) return value;
  if (Array.isArray(target)) {
    const copy: unknown[] = Array.from(target as unknown[]);
    copy[Number(head)] = setIn(copy[Number(head)], rest, value);
    return copy;
  }
  const record = (target ?? {}) as Record<string, unknown>;
  const next = { ...record, [head]: setIn(record[head], rest, value) };
  if (next[head] === undefined) {
    // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- removing an optional key
    delete next[head];
  }
  return next;
};

export const getIn = (target: unknown, path: string): unknown =>
  path.split('.').reduce<unknown>((value, part) => {
    if (value === null || typeof value !== 'object') return undefined;
    return (value as Record<string, unknown>)[part];
  }, target);

export const fieldId = (field: string): string => `f-${field.replace(/\./g, '-')}`;

const SAVE_DELAY_MS = 700;
/** Well over the 15–40 seconds a portrait takes: a request that hangs ends as a failure. */
const PORTRAIT_TIMEOUT_MS = 90 * 1000;

/** Paints the portrait of a published invitation, or waits for the visit already painting it. */
const paintPortrait = async (id: string): Promise<PortraitResult> => {
  const ask = async () => {
    const response = await fetch('/api/portrait', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
      signal: AbortSignal.timeout(PORTRAIT_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(String(response.status));
    return (await response.json()) as PortraitResult;
  };
  try {
    let outcome = await ask();
    for (let tries = 0; outcome.status === 'pending' && tries < 20; tries += 1) {
      await new Promise((resolve) => setTimeout(resolve, 5000));
      outcome = await ask();
    }
    if (outcome.status !== 'pending') return outcome;
  } catch {
    // Said below.
  }
  return {
    status: 'failed',
    message: {
      en: 'We lost the connection while painting it.',
      ar: 'انقطع الاتصال أثناء تجهيز الصورة.',
    },
  };
};

export function EditorProvider({
  id,
  initial,
  awaitsPortrait,
  nameRules: loadedRules,
  children,
}: {
  id: string;
  initial: Draft;
  awaitsPortrait: boolean;
  nameRules: NameRules | null;
  children: ReactNode;
}) {
  const [draft, setDraft] = useState(initial);
  const [shown, setShown] = useState<ReadonlySet<string>>(new Set());
  const [showAll, setShowAll] = useState(false);
  const [status, setStatus] = useState<SaveStatus>('saved');
  // The names can lock while the page is open: a save then says so.
  const [lockedSince, setLockedSince] = useState(false);

  const latest = useRef(draft);
  const savedVersion = useRef(draft);
  const inFlight = useRef<Promise<boolean> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const save = useCallback(async (): Promise<boolean> => {
    // One save at a time; changes made meanwhile are saved right after.
    while (inFlight.current) await inFlight.current;
    let ok = true;
    while (ok && latest.current !== savedVersion.current) {
      const snapshot = latest.current;
      setStatus('saving');
      const attempt = (async () => {
        for (let tries = 0; tries < 3; tries += 1) {
          try {
            const result = await saveDraftAction(id, snapshot);
            if (result.ok) {
              savedVersion.current = snapshot;
              if (result.gone.length > 0) {
                // Deleted as unused by a publish in another tab, before this draft used them again.
                latest.current = withoutPhotos(latest.current, result.gone);
                setDraft(latest.current);
              }
              if (result.names) {
                setLockedSince(true);
                const { bride, groom } = latest.current;
                if (
                  bride.fullName !== result.names.bride ||
                  groom.fullName !== result.names.groom
                ) {
                  latest.current = withLockedNames(latest.current, result.names);
                  setDraft(latest.current);
                }
              }
              return true;
            }
            if (result.reason === 'closed') {
              // The wedding day ended while the page was open: nothing left to save. The page says so.
              savedVersion.current = latest.current;
              window.location.reload();
              return false;
            }
            if (result.reason === 'forbidden') return false;
          } catch {
            // Network hiccup: back off and retry.
          }
          await new Promise((resolve) => setTimeout(resolve, 800 * (tries + 1)));
        }
        return false;
      })();
      inFlight.current = attempt;
      ok = await attempt;
      inFlight.current = null;
    }
    setStatus(ok ? 'saved' : 'error');
    return ok;
  }, [id]);

  const schedule = useCallback(() => {
    setStatus('unsaved');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), SAVE_DELAY_MS);
  }, [save]);

  const commit = useCallback(
    (next: Draft) => {
      latest.current = next;
      setDraft(next);
      schedule();
    },
    [schedule],
  );

  const update = useCallback(
    (path: string, value: unknown) => {
      commit(setIn(latest.current, path.split('.'), value) as Draft);
    },
    [commit],
  );

  const replace = useCallback(
    (recipe: (draft: Draft) => void) => {
      const next = structuredClone(latest.current);
      recipe(next);
      commit(next);
    },
    [commit],
  );

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    return save();
  }, [save]);

  // The portrait is painted after the invitation is live, and joins it there by itself. Kept here
  // rather than on a step, so its progress and any failure follow the couple around the editor.
  const [painting, setPainting] = useState<{ result: PortraitResult; source: string } | null>(() =>
    awaitsPortrait
      ? { result: { status: 'pending' }, source: initial.childhood.awaited ?? '' }
      : null,
  );
  const run = useRef(0);
  const paint = useCallback(
    async (source: string) => {
      const current = (run.current += 1);
      const result = await paintPortrait(id);
      // Published again since: that run has the answer.
      if (run.current !== current) return;
      if (result.status === 'ready' && result.portrait.source === portraitSource(latest.current)) {
        replace((next) => {
          next.childhood.portrait = result.portrait;
        });
      }
      setPainting({ result, source });
    },
    [id, replace],
  );
  const followPortrait = useCallback(
    (result: PortraitResult) => {
      const source = portraitSource(latest.current);
      setPainting({ result, source });
      if (result.status === 'pending') void paint(source);
    },
    [paint],
  );
  // An earlier visit ended before the portrait was done: carry on.
  useEffect(() => {
    if (awaitsPortrait) void paint(initial.childhood.awaited ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, for what the page loaded with
  }, []);
  const portrait = painting?.source === portraitSource(draft) ? painting.result : null;

  // Warn before leaving with unsaved changes; save when the tab is hidden.
  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (latest.current !== savedVersion.current) event.preventDefault();
    };
    const hidden = () => {
      if (document.visibilityState === 'hidden') void flush();
    };
    window.addEventListener('beforeunload', beforeUnload);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, [flush]);

  const errors = useMemo(
    () => validateDraft(draft, { today: todayIn(draft.event.timeZone) }).errors,
    [draft],
  );

  const touch = useCallback((field: string) => {
    setShown((previous) => (previous.has(field) ? previous : new Set([...previous, field])));
  }, []);
  const reveal = useCallback((fields: readonly string[]) => {
    setShown((previous) => new Set([...previous, ...fields]));
  }, []);
  const revealAll = useCallback(() => {
    setShowAll(true);
  }, []);
  const visibleError = useCallback(
    (field: string) => (showAll || shown.has(field) ? errors[field] : undefined),
    [errors, shown, showAll],
  );

  const nameRules = useMemo(
    () => (loadedRules && lockedSince ? { ...loadedRules, locked: true } : loadedRules),
    [loadedRules, lockedSince],
  );

  const value = useMemo<EditorContextValue>(
    () => ({
      id,
      draft,
      update,
      replace,
      errors,
      visibleError,
      touch,
      reveal,
      revealAll,
      status,
      flush,
      portrait,
      followPortrait,
      nameRules,
    }),
    [
      id,
      draft,
      update,
      replace,
      errors,
      visibleError,
      touch,
      reveal,
      revealAll,
      status,
      flush,
      portrait,
      followPortrait,
      nameRules,
    ],
  );
  return <EditorContext.Provider value={value}>{children}</EditorContext.Provider>;
}
