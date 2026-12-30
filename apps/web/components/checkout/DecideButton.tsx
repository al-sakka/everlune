'use client';

import type { ReactNode } from 'react';
import { useFormStatus } from 'react-dom';

/** A button of the approval form, which waits while either answer is on its way. */
export function DecideButton({
  decision,
  className,
  children,
  label,
}: {
  readonly decision: 'approve' | 'decline';
  readonly className: string | undefined;
  readonly children: ReactNode;
  /** Says whose transfer it is, where many buttons read the same. */
  readonly label: string;
}) {
  const { pending, data } = useFormStatus();
  return (
    <button
      type="submit"
      name="decision"
      value={decision}
      className={className}
      disabled={pending}
      aria-label={label}
    >
      {pending && data.get('decision') === decision ? 'Saving…' : children}
    </button>
  );
}
