import type { RenderContext } from '@everlune/invitation-core';

const SENTENCE_END = /(?<=[.!?؟。…])\s+|\n+/u;

/**
 * Splits text into pages of at most `max` characters, breaking between sentences (or, for a
 * single very long sentence, between words). Lets a fixed-size stage present long customer
 * text as a sequence of readable beats instead of overflowing.
 */
export const pageText = (text: string, max: number): string[] => {
  const pages: string[] = [];
  let page = '';
  const push = () => {
    if (page.trim()) pages.push(page.trim());
    page = '';
  };
  for (const sentence of text.split(SENTENCE_END)) {
    const candidate = page ? `${page} ${sentence}` : sentence;
    if (candidate.length <= max) {
      page = candidate;
      continue;
    }
    push();
    if (sentence.length <= max) {
      page = sentence;
      continue;
    }
    for (const word of sentence.split(/\s+/)) {
      const next = page ? `${page} ${word}` : word;
      if (next.length > max && page) push();
      page = page ? `${page} ${word}` : word;
    }
  }
  push();
  return pages.length > 0 ? pages : [text];
};

/** Splits a list into chunks of `size` (the last may be shorter). */
export const chunk = <T>(items: readonly T[], size: number): T[][] => {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
};

/** The first letter of each partner's display name, for monograms and photo fallbacks. */
export const initials = (context: RenderContext): readonly [string, string] => {
  const first = (name: string) => Array.from(name.trim())[0]?.toLocaleUpperCase() ?? '';
  return [first(context.couple.partner1.name), first(context.couple.partner2.name)];
};

/**
 * Length class of the couple's display names, so display type can step down for long names
 * instead of overflowing a fixed stage: `short` (up to 20 characters together), `long` (up to
 * 36) or `longer`.
 */
export const nameLength = (context: RenderContext): 'short' | 'long' | 'longer' => {
  const total = context.couple.partner1.name.length + context.couple.partner2.name.length;
  return total <= 20 ? 'short' : total <= 36 ? 'long' : 'longer';
};
