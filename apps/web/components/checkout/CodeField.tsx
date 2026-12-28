'use client';

import { type RefObject, useState } from 'react';
import { CODE_LENGTH, codeDigits } from '@/lib/code-digits';
import styles from './EmailSignIn.module.css';

const PLACES = Array.from({ length: CODE_LENGTH }, (_, index) => index);

const place = (index: number) => ({ '--i': index }) as React.CSSProperties;

/**
 * A code in six squares. One real field lies over them, so typing, pasting, a phone's suggestion
 * and screen readers all work as in any other; the squares only draw what it holds. When the code
 * is right they light up, gather and become a full moon with a tick.
 */
export function CodeField({
  id,
  field,
  state,
  onComplete,
  ...described
}: {
  readonly id: string;
  readonly field: RefObject<HTMLInputElement | null>;
  readonly state: 'ready' | 'checking' | 'wrong' | 'right';
  readonly onComplete: () => void;
  readonly 'aria-invalid'?: boolean;
  readonly 'aria-describedby'?: string;
}) {
  const [code, setCode] = useState('');
  return (
    <div className={styles['code']} data-state={state} dir="ltr">
      <div className={styles['squares']} aria-hidden="true">
        {PLACES.map((index) => (
          <span
            key={index}
            className={styles['square']}
            style={place(index)}
            data-filled={index < code.length || undefined}
            data-next={index === Math.min(code.length, CODE_LENGTH - 1) || undefined}
          >
            {code[index] && <b>{code[index]}</b>}
          </span>
        ))}
      </div>
      <input
        ref={field}
        id={id}
        className={styles['codeInput']}
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        value={code}
        readOnly={state === 'checking' || state === 'right'}
        onChange={(event) => {
          const digits = codeDigits(event.target.value).slice(0, CODE_LENGTH);
          setCode(digits);
          // The last digit is the whole answer: no need to look for the button.
          if (digits.length === CODE_LENGTH && digits !== code) onComplete();
        }}
        onSelect={({ currentTarget: input }) => {
          // The squares fill in order, so typing always continues at the end.
          const end = input.value.length;
          if (input.selectionStart === input.selectionEnd && input.selectionEnd !== end) {
            input.setSelectionRange(end, end);
          }
        }}
        {...described}
      />
      {state === 'right' && (
        <div className={styles['moon']} aria-hidden="true">
          <span className={styles['ring']} />
          {PLACES.map((index) => (
            <span key={index} className={styles['star']} style={place(index)} />
          ))}
          <svg viewBox="0 0 24 24" focusable="false">
            <path d="m6.5 12.6 3.7 3.7 7.4-8" pathLength={1} />
          </svg>
        </div>
      )}
    </div>
  );
}
