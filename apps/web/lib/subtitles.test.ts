import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readSubtitles } from './subtitles';

describe('subtitles', () => {
  it('reads times with and without hours, names and several lines', () => {
    expect(
      readSubtitles(
        'WEBVTT\r\n\r\n00:01.500 --> 01:02.250\r\nHello\r\nthere\r\n\r\nlast\r\n01:00:00.000 --> 01:00:01.000 align:start\r\nBye\r\n',
      ),
    ).toEqual([
      { start: 1.5, end: 62.25, text: 'Hello\nthere' },
      { start: 3600, end: 3601, text: 'Bye' },
    ]);
  });

  it.each(['en', 'ar'])('reads every line of the film in %s', (language) => {
    const file = new URL(`../public/film/everlune-v2.${language}.vtt`, import.meta.url);
    const lines = readSubtitles(readFileSync(file, 'utf8'));
    expect(lines).toHaveLength(29);
    for (const { start, end, text } of lines) {
      expect(end).toBeGreaterThan(start);
      expect(text).not.toBe('');
    }
  });
});
