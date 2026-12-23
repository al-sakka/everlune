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
import type { Draft } from '@/lib/editor/draft';
import { localDate, validateDraft, type FieldErrors } from '@/lib/editor/validate';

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
  readonly visibleError: (field: string) => string | undefined;
  readonly touch: (field: string) => void;
  readonly reveal: (fields: readonly string[]) => void;
  readonly revealAll: () => void;
  readonly status: SaveStatus;
  /** Saves now (if needed) and resolves when the server has the latest draft. */
  readonly flush: () => Promise<boolean>;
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

export function EditorProvider({
  id,
  initial,
  children,
}: {
  id: string;
  initial: Draft;
  children: ReactNode;
}) {
  const [draft, setDraft] = useState(initial);
  const [shown, setShown] = useState<ReadonlySet<string>>(new Set());
  const [showAll, setShowAll] = useState(false);
  const [status, setStatus] = useState<SaveStatus>('saved');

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
              return true;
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

  const [today] = useState(() => localDate());
  const errors = useMemo(() => validateDraft(draft, { today }).errors, [draft, today]);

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
    }),
    [id, draft, update, replace, errors, visibleError, touch, reveal, revealAll, status, flush],
  );
  return <EditorContext.Provider value={value}>{children}</EditorContext.Provider>;
}
