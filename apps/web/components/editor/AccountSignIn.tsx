'use client';

import { useRouter } from 'next/navigation';
import { SignInForm } from './SignInForm';

/** Sign-in on the account page; returns to `next` (an in-app path) afterwards. */
export function AccountSignIn({
  next,
  localOutbox,
}: {
  readonly next: string | null;
  readonly localOutbox: boolean;
}) {
  const router = useRouter();
  return (
    <SignInForm
      localOutbox={localOutbox}
      submitLabel="Email me a code"
      onSignedIn={() => {
        if (next) router.push(next);
        else router.refresh();
      }}
    />
  );
}
