'use client';

import { useFormStatus } from 'react-dom';
import { startInvitation } from '@/app/(site)/create/actions';
import styles from './Editor.module.css';

function Submit({
  children,
  variant,
}: {
  children: React.ReactNode;
  variant: 'primary' | 'secondary';
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={variant === 'primary' ? styles['primary'] : styles['secondary']}
      disabled={pending}
    >
      {pending ? 'Opening…' : children}
    </button>
  );
}

/** Starts (or, with `fresh`, restarts) an invitation; sends the browser's time zone along. */
export function StartForm({
  label,
  fresh = false,
  variant = 'primary',
}: {
  readonly label: string;
  readonly fresh?: boolean;
  readonly variant?: 'primary' | 'secondary';
}) {
  return (
    <form
      action={startInvitation}
      onSubmit={(event) => {
        const zone = event.currentTarget.elements.namedItem('timeZone');
        if (zone instanceof HTMLInputElement)
          zone.value = Intl.DateTimeFormat().resolvedOptions().timeZone;
      }}
    >
      <input type="hidden" name="timeZone" defaultValue="" />
      {fresh && <input type="hidden" name="fresh" value="1" />}
      <Submit variant={variant}>{label}</Submit>
    </form>
  );
}
