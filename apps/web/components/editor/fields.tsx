'use client';

import type { ReactNode } from 'react';
import { useSay } from '@/components/language/LanguageProvider';
import { textDirection } from '@/lib/language';
import { fieldId, getIn, useEditor } from './state';
import styles from './Editor.module.css';

/**
 * Form fields bound to the draft by path. Each renders a visible label, an optional hint, a
 * live character count near the limit and its error (announced, and linked with
 * aria-describedby), and marks itself touched on blur so errors appear once it is left.
 */

export const OPTIONAL = { en: 'Optional', ar: 'اختياري' };

interface FieldShellProps {
  readonly field: string;
  readonly label: string;
  readonly hint?: ReactNode;
  readonly optional?: boolean | undefined;
  readonly count?: { readonly value: string; readonly max: number };
  readonly children: (props: {
    id: string;
    describedBy: string | undefined;
    invalid: boolean;
  }) => ReactNode;
}

function FieldShell({ field, label, hint, optional, count, children }: FieldShellProps) {
  const say = useSay();
  const { visibleError } = useEditor();
  const id = fieldId(field);
  const error = visibleError(field);
  const near = count && count.value.length > count.max * 0.8;
  const describedBy =
    [hint ? `${id}-hint` : '', error ? `${id}-error` : '', near ? `${id}-count` : '']
      .filter(Boolean)
      .join(' ') || undefined;
  return (
    <div className={styles['field']} data-invalid={error ? '' : undefined}>
      <div className={styles['labelRow']}>
        <label className={styles['label']} htmlFor={id}>
          {label}
          {optional && <span className={styles['optional']}>{say(OPTIONAL)}</span>}
        </label>
        {near && (
          <span
            id={`${id}-count`}
            className={styles['count']}
            data-over={count.value.length > count.max ? '' : undefined}
          >
            {count.value.length}/{count.max}
          </span>
        )}
      </div>
      {hint && (
        <p id={`${id}-hint`} className={styles['hint']}>
          {hint}
        </p>
      )}
      {children({ id, describedBy, invalid: Boolean(error) })}
      {error && (
        <p id={`${id}-error`} className={styles['error']} role="alert">
          <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14">
            <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path
              d="M8 4.5v4.2M8 11.2v.3"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
          {say(error)}
        </p>
      )}
    </div>
  );
}

interface TextProps {
  readonly field: string;
  readonly label: string;
  readonly hint?: ReactNode;
  readonly optional?: boolean | undefined;
  readonly placeholder?: string | undefined;
  readonly max?: number | undefined;
  readonly type?: 'text' | 'email' | 'url' | 'tel' | 'date' | 'time' | undefined;
  readonly autoComplete?: string | undefined;
  readonly inputMode?: 'text' | 'email' | 'url' | 'tel' | 'numeric' | undefined;
  readonly min?: string | undefined;
  readonly readOnly?: boolean | undefined;
}

export function TextField({
  field,
  label,
  hint,
  optional,
  placeholder,
  max,
  type = 'text',
  autoComplete = 'off',
  inputMode,
  min,
  readOnly,
}: TextProps) {
  const { draft, update, touch } = useEditor();
  const raw = getIn(draft, field);
  const value = typeof raw === 'string' ? raw : '';
  return (
    <FieldShell
      field={field}
      label={label}
      hint={hint}
      optional={optional}
      {...(max ? { count: { value, max } } : {})}
    >
      {({ id, describedBy, invalid }) => (
        <input
          id={id}
          className={styles['input']}
          type={type}
          dir={
            type === 'text'
              ? textDirection(value, draft.language)
              : type === 'url'
                ? 'ltr'
                : undefined
          }
          value={value}
          placeholder={placeholder}
          autoComplete={autoComplete}
          inputMode={inputMode}
          min={min}
          readOnly={readOnly}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          aria-required={optional ? undefined : true}
          onChange={(event) => {
            update(field, event.target.value);
          }}
          onBlur={() => {
            touch(field);
          }}
        />
      )}
    </FieldShell>
  );
}

export function TextArea({
  field,
  label,
  hint,
  optional,
  placeholder,
  max,
  rows = 3,
}: Omit<TextProps, 'type' | 'autoComplete' | 'inputMode' | 'min' | 'readOnly'> & {
  readonly rows?: number;
}) {
  const { draft, update, touch } = useEditor();
  const raw = getIn(draft, field);
  const value = typeof raw === 'string' ? raw : '';
  return (
    <FieldShell
      field={field}
      label={label}
      hint={hint}
      optional={optional}
      {...(max ? { count: { value, max } } : {})}
    >
      {({ id, describedBy, invalid }) => (
        <textarea
          id={id}
          className={styles['textarea']}
          dir={textDirection(value, draft.language)}
          value={value}
          rows={rows}
          placeholder={placeholder}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          aria-required={optional ? undefined : true}
          onChange={(event) => {
            update(field, event.target.value);
          }}
          onBlur={() => {
            touch(field);
          }}
        />
      )}
    </FieldShell>
  );
}

export function SelectField({
  field,
  label,
  hint,
  options,
}: {
  readonly field: string;
  readonly label: string;
  readonly hint?: ReactNode;
  readonly options: readonly { readonly value: string; readonly label: string }[];
}) {
  const { draft, update, touch } = useEditor();
  const raw = getIn(draft, field);
  const value = typeof raw === 'string' ? raw : '';
  return (
    <FieldShell field={field} label={label} hint={hint}>
      {({ id, describedBy, invalid }) => (
        <select
          id={id}
          className={styles['select']}
          value={value}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          onChange={(event) => {
            update(field, event.target.value);
          }}
          onBlur={() => {
            touch(field);
          }}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </FieldShell>
  );
}

export function Toggle({
  field,
  label,
  hint,
  values = [true, false],
}: {
  readonly field: string;
  readonly label: string;
  readonly hint?: ReactNode;
  /** The field's value when on and when off (a boolean by default). */
  readonly values?: readonly [on: unknown, off: unknown];
}) {
  const say = useSay();
  const { draft, update, visibleError } = useEditor();
  const id = fieldId(field);
  const checked = getIn(draft, field) === values[0];
  const error = visibleError(field);
  return (
    <div className={styles['toggleRow']} data-invalid={error ? '' : undefined}>
      <input
        id={id}
        type="checkbox"
        role="switch"
        className={styles['switch']}
        checked={checked}
        aria-describedby={
          [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') ||
          undefined
        }
        aria-invalid={error ? true : undefined}
        onChange={(event) => {
          update(field, event.target.checked ? values[0] : values[1]);
        }}
      />
      <div>
        <label htmlFor={id} className={styles['toggleLabel']}>
          {label}
        </label>
        {hint && (
          <p id={`${id}-hint`} className={styles['hint']}>
            {hint}
          </p>
        )}
        {error && (
          <p id={`${id}-error`} className={styles['error']} role="alert">
            {say(error)}
          </p>
        )}
      </div>
    </div>
  );
}

/** A whole number chosen with − and + buttons (a party size, a count). */
export function StepperField({
  field,
  label,
  hint,
  min,
  max,
  unit,
}: {
  readonly field: string;
  readonly label: string;
  readonly hint?: ReactNode;
  readonly min: number;
  readonly max: number;
  /** Spoken with the number, e.g. "people". */
  readonly unit: string;
}) {
  const say = useSay();
  const { draft, update } = useEditor();
  const id = fieldId(field);
  const raw = getIn(draft, field);
  const value = typeof raw === 'number' ? Math.min(Math.max(raw, min), max) : min;
  return (
    <div className={styles['field']}>
      <span className={styles['label']} id={`${id}-label`}>
        {label}
      </span>
      <div
        className={styles['stepper']}
        role="group"
        aria-labelledby={`${id}-label`}
        aria-describedby={hint ? `${id}-hint` : undefined}
      >
        <button
          type="button"
          className={styles['stepperButton']}
          aria-label={say({ en: `Fewer ${unit}`, ar: `أقل: ${unit}` })}
          disabled={value <= min}
          onClick={() => {
            update(field, Math.max(min, value - 1));
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M6 12h12" />
          </svg>
        </button>
        <output id={id} className={styles['stepperValue']} aria-live="polite">
          {value} <span className={styles['visuallyHidden']}>{unit}</span>
        </output>
        <button
          type="button"
          className={styles['stepperButton']}
          aria-label={say({ en: `More ${unit}`, ar: `أكثر: ${unit}` })}
          disabled={value >= max}
          onClick={() => {
            update(field, Math.min(max, value + 1));
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M6 12h12M12 6v12" />
          </svg>
        </button>
      </div>
      {hint && (
        <p id={`${id}-hint`} className={styles['hint']}>
          {hint}
        </p>
      )}
    </div>
  );
}

/** A titled group of fields. */
export function Card({
  title,
  description,
  children,
  aside,
}: {
  readonly title?: string | undefined;
  readonly description?: ReactNode;
  readonly children: ReactNode;
  readonly aside?: ReactNode;
}) {
  return (
    <section className={styles['card']}>
      {(title ?? aside) && (
        <header className={styles['cardHeader']}>
          <div>
            {title && <h2 className={styles['cardTitle']}>{title}</h2>}
            {description && <p className={styles['cardDescription']}>{description}</p>}
          </div>
          {aside}
        </header>
      )}
      {children}
    </section>
  );
}
