import { InvitationView } from '@everlune/invitation-react';
import { notFound } from 'next/navigation';
import { InvitationCredit } from '@/components/InvitationCredit';
import { loadPreview } from '@/lib/preview-data';
import { reportInvitationError } from '@/lib/pipeline';

interface PreviewPageProps {
  readonly template: string;
  readonly sample: string;
  readonly preset?: string | undefined;
}

/** Renders a sample with a chosen template exactly as guests would see it. */
export async function PreviewPage({ template, sample, preset }: PreviewPageProps) {
  const result = await loadPreview(template, sample, preset);
  if (!result) notFound();
  if (!result.ok) {
    reportInvitationError(result.error, { template, sample, preset: preset ?? '' });
    return (
      <main style={{ padding: '2rem', fontFamily: 'system-ui, sans-serif' }}>
        <h1>Preview failed: {result.error.code}</h1>
        <pre style={{ whiteSpace: 'pre-wrap' }}>{result.error.message}</pre>
      </main>
    );
  }
  const { context, template: view } = result.value;
  return (
    <InvitationView
      context={context}
      template={view}
      footer={context.credit ? <InvitationCredit context={context} /> : null}
    />
  );
}
