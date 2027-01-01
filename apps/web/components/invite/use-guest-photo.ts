'use client';

import { useEffect, useState } from 'react';
import {
  type CardSaved,
  type CardSource,
  type GuestInvitation,
  TALL_CARD,
  WIDE_CARD,
} from '@/lib/invite/card';
import type { Language } from '@/lib/language';
import {
  type CardAssets,
  cardBlob,
  type CardInput,
  drawTallCard,
  drawWideCard,
  loadCardAssets,
  loadCardFonts,
} from './draw-card';

const SAVE_PATIENCE_MS = 8000;
const UPLOAD_LIMIT_MS = 60_000;

const render = async (
  size: { readonly width: number; readonly height: number },
  draw: (ctx: CanvasRenderingContext2D, input: CardInput) => void,
  input: CardInput,
): Promise<Blob> => {
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No canvas');
  draw(ctx, input);
  return cardBlob(canvas);
};

const upload = async (
  query: { readonly invitation: string; readonly guest: string; readonly stamp: string },
  photo: Blob,
): Promise<CardSaved> => {
  const response = await fetch(`/api/guest-cards?${new URLSearchParams(query).toString()}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'image/jpeg' },
    // A copy in memory: Safari sometimes sends a canvas's blob as an empty file.
    body: await photo.arrayBuffer(),
    signal: AbortSignal.timeout(UPLOAD_LIMIT_MS),
  });
  return (await response.json()) as CardSaved;
};

/**
 * `partial`: a picture or a font did not arrive, so it is not kept for the link.
 * `unsaved`, `full`: the photo can be sent, but the link's own preview does not show it (yet, or
 * today: no more can be stored).
 */
export type PhotoState = 'drawing' | 'saving' | 'saved' | 'partial' | 'unsaved' | 'full' | 'failed';

/** What the cards are drawn with; null while it loads. `reload` asks again for what is missing. */
const useCardAssets = (source: CardSource) => {
  const [round, setRound] = useState(0);
  const { details } = source;
  const [loaded, setLoaded] = useState<{
    readonly details: CardSource['details'];
    readonly round: number;
    readonly assets: CardAssets;
  } | null>(null);
  useEffect(() => {
    let stale = false;
    void loadCardAssets(details).then((assets) => {
      if (!stale) setLoaded({ details, round, assets });
    });
    return () => {
      stale = true;
    };
  }, [details, round]);
  const assets = loaded?.details === details && loaded.round === round ? loaded.assets : null;
  return {
    assets,
    reload: () => {
      if (!assets?.complete) setRound((count) => count + 1);
    },
  };
};

/**
 * A guest's photo as a file, ready before they tap Share: browsers only open the share sheet
 * straight after a tap, so there is no time to draw it then. The wide one for link previews is
 * stored when what it shows has changed.
 */
export const useGuestPhoto = ({
  invitationId,
  guest,
  source,
  language,
  onSaved,
  onOutdated,
}: {
  invitationId: string;
  guest: GuestInvitation | null;
  source: CardSource;
  /** The invitation's. */
  language: Language;
  onSaved: (code: string, stamp: string) => void;
  /** The invitation or the signature changed since the page opened: what photos show now. */
  onOutdated: (source: CardSource) => void;
}) => {
  const { assets, reload } = useCardAssets(source);
  const [photo, setPhoto] = useState<{ key: string; file: File | null; state: PhotoState } | null>(
    null,
  );
  const [attempt, setAttempt] = useState(0);
  const { stamp } = source;
  const key = guest ? `${guest.code}:${stamp}:${String(attempt)}` : null;

  useEffect(() => {
    if (!guest || !assets || !key) return;
    const run = { cancelled: false };
    const show = (file: File | null, state: PhotoState) => {
      if (!run.cancelled) setPhoto({ key, file, state });
    };
    void (async () => {
      const input = { ...source, assets, guest, language };
      let file: File;
      let whole: boolean;
      try {
        whole = (await loadCardFonts(source.details, guest.name, language)) && assets.complete;
        const blob = await render(TALL_CARD, drawTallCard, input);
        file = new File([blob], `${guest.code}.jpg`, { type: 'image/jpeg' });
      } catch {
        show(null, 'failed');
        return;
      }
      // Stored, it would pass for the finished one from now on.
      if (!whole) {
        show(file, 'partial');
        return;
      }
      if (guest.cardStamp === stamp) {
        show(file, 'saved');
        return;
      }
      show(file, 'saving');
      // On a slow connection, sending is not held back any longer than this.
      const slow = setTimeout(() => {
        show(file, 'unsaved');
      }, SAVE_PATIENCE_MS);
      try {
        // Finished even when the couple has moved on: the guest's link still needs it.
        const saved = await upload(
          { invitation: invitationId, guest: guest.code, stamp },
          await render(WIDE_CARD, drawWideCard, input),
        );
        if (saved.result === 'outdated') {
          onOutdated(saved.source);
          return;
        }
        show(file, saved.result === 'refused' ? 'unsaved' : saved.result);
        if (saved.result === 'saved') onSaved(guest.code, stamp);
      } catch {
        show(file, 'unsaved');
      } finally {
        clearTimeout(slow);
      }
    })();
    return () => {
      run.cancelled = true;
    };
    // `key` stands for the guest and what the photo shows: `guest` itself also changes when its
    // photo is saved, which is no reason to draw it again.
  }, [key, assets]);

  const current = photo?.key === key ? photo : null;
  const state: PhotoState = current?.state ?? 'drawing';
  return {
    assets,
    file: current?.file ?? null,
    state,
    retry: () => {
      reload();
      setAttempt((count) => count + 1);
    },
  };
};
