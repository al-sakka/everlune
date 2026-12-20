import { Fragment } from 'react';

export interface ParagraphsProps {
  readonly text: string;
  readonly className?: string | undefined;
}

/**
 * Renders multi-line user text safely: blank lines become paragraphs, single line breaks
 * become <br>. Never interprets markup. Each paragraph picks its own direction (`dir="auto"`),
 * so an English paragraph inside an Arabic invitation is laid out correctly.
 */
export function Paragraphs({ text, className }: ParagraphsProps) {
  return (
    <>
      {text.split(/\n{2,}/).map((paragraph, index) => {
        const lines = paragraph.split('\n');
        return (
          <p key={index} className={className} dir="auto">
            {lines.map((line, lineIndex) => (
              <Fragment key={lineIndex}>
                {lineIndex > 0 && <br />}
                {line}
              </Fragment>
            ))}
          </p>
        );
      })}
    </>
  );
}
