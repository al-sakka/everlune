import { SAMPLES } from '@everlune/fixtures';
import { templateRegistry } from '@everlune/invitation-templates';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { pipeline } from '@/lib/pipeline';
import { previewEnabled } from '@/lib/preview';
import styles from '../site.module.css';

export const metadata: Metadata = {
  title: 'Template preview',
  robots: { index: false, follow: false },
};

/**
 * Developer preview: every template × every sample, with engine diagnostics. Diagnostics are
 * computed with the synchronous pipeline stages only — no template code is loaded here.
 */
export default function PreviewIndex() {
  if (!previewEnabled) notFound();
  const templates = templateRegistry.list();

  return (
    <main lang="en" dir="ltr" className={styles['page']}>
      <h1 className={styles['title']}>Template preview</h1>
      <p className={styles['lead']}>
        Render any sample invitation with any registered template and preset. Pages are pre-rendered
        exactly like public invitations.
      </p>

      <h2 className={styles['sectionTitle']}>Templates</h2>
      <ul className={styles['cards']}>
        {templates.map((template) => (
          <li key={template.id} className={styles['card']}>
            <h3>
              {template.name.en} <span className={styles['muted']}>v{template.version}</span>
            </h3>
            <p>{template.description.en}</p>
            <p className={styles['muted']}>
              Presets:{' '}
              {template.presets.length > 0
                ? template.presets.map((p) => p.name.en).join(', ')
                : 'none'}
            </p>
          </li>
        ))}
      </ul>

      <h2 className={styles['sectionTitle']}>Samples × templates</h2>
      <div className={styles['tableWrap']}>
        <table className={styles['table']}>
          <thead>
            <tr>
              <th scope="col">Sample</th>
              {templates.map((template) => (
                <th key={template.id} scope="col">
                  {template.name.en}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SAMPLES.map((sample) => (
              <tr key={sample.id}>
                <th scope="row">
                  {sample.label}
                  <div className={styles['muted']}>{sample.description}</div>
                </th>
                {templates.map((template) => {
                  const result = pipeline.prepareContext(sample.invitation, {
                    templateOverride: { id: template.id },
                  });
                  const warnings = result.ok
                    ? result.value.context.diagnostics.filter((d) => d.severity === 'warning')
                    : [];
                  const base = `/preview/${template.id}/${sample.id}`;
                  return (
                    <td key={template.id}>
                      <div className={styles['links']}>
                        <Link href={base} prefetch={false}>
                          Default
                        </Link>
                        {template.presets.map((preset) => (
                          <Link key={preset.id} href={`${base}/${preset.id}`} prefetch={false}>
                            {preset.name.en}
                          </Link>
                        ))}
                      </div>
                      {!result.ok ? (
                        <p className={styles['warning']}>{result.error.code}</p>
                      ) : warnings.length === 0 ? (
                        <p className={styles['ok']}>No warnings</p>
                      ) : (
                        <ul className={styles['diagnostics']}>
                          {warnings.map((d, i) => (
                            <li key={i}>{d.message}</li>
                          ))}
                        </ul>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
