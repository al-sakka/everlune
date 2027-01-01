'use client';

import Link from 'next/link';
import type { ComponentProps } from 'react';
import type { Words } from '@/lib/language';
import { useSay } from './LanguageProvider';

/** A link of a server component whose name for screen readers says more than its text. */
export function LabelledLink({
  label,
  ...props
}: Omit<ComponentProps<typeof Link>, 'aria-label'> & { readonly label: Words }) {
  return <Link {...props} aria-label={useSay()(label)} />;
}
