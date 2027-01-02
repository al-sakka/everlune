export interface Subtitle {
  readonly start: number;
  readonly end: number;
  readonly text: string;
}

const seconds = (time: string) =>
  time.split(':').reduce((total, part) => total * 60 + Number(part), 0);

/** The lines of a WebVTT file. Notes, styles and positions are left out: the film uses none. */
export const readSubtitles = (vtt: string): Subtitle[] =>
  vtt
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .flatMap((block) => {
      const match = /^([\d:.]+) --> ([\d:.]+)[^\n]*\n([\s\S]+)$/m.exec(block.trim());
      if (!match) return [];
      const [, start = '', end = '', text = ''] = match;
      return [{ start: seconds(start), end: seconds(end), text }];
    });
