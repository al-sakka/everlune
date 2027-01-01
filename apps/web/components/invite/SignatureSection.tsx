'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { saveInkAction } from '@/app/(site)/account/invite/actions';
import editor from '@/components/editor/Editor.module.css';
import { InkSignature } from '@/components/InkSignature';
import { useSay } from '@/components/language/LanguageProvider';
import type { Words } from '@/lib/language';
import type { CardSource } from '@/lib/invite/card';
import type { Ink } from '@/lib/invite/ink';
import styles from './Invite.module.css';
import { OFFLINE } from '@/lib/offline';
import { SignaturePad } from './SignaturePad';

/** The couple's signature on every personal invitation: their names in script, or by hand. */
export function SignatureSection({
  invitationId,
  source,
  signing,
  setSigning,
  hasGuests,
  onChange,
}: {
  readonly invitationId: string;
  readonly source: CardSource;
  /** Whether the pad is open; the form above opens it too. */
  readonly signing: boolean;
  readonly setSigning: (signing: boolean) => void;
  readonly hasGuests: boolean;
  readonly onChange: (source: CardSource) => void;
}) {
  const say = useSay();
  const id = useId();
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<Words | null>(null);
  const [changed, setChanged] = useState(false);
  const section = useRef<HTMLElement>(null);
  const signButton = useRef<HTMLButtonElement>(null);
  /** The control in use is going away: the button takes the focus once it is on the page. */
  const returning = useRef(false);

  useEffect(() => {
    if (!returning.current || !signButton.current) return;
    returning.current = false;
    signButton.current.focus();
  });

  useEffect(() => {
    if (signing) section.current?.scrollIntoView({ block: 'nearest' });
  }, [signing]);

  const save = async (ink: Ink | null) => {
    if (saving) return;
    setSaving(true);
    setProblem(null);
    try {
      const next = await saveInkAction(invitationId, ink);
      if (!next) {
        setProblem({
          en: 'We could not save your signature. Try again.',
          ar: 'تعذّر حفظ توقيعك. حاول مجددًا.',
        });
        return;
      }
      returning.current = true;
      onChange(next);
      setSigning(false);
      setChanged(true);
    } catch {
      setProblem(OFFLINE);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      ref={section}
      className={`${editor['card'] ?? ''} ${styles['signing'] ?? ''}`}
      aria-labelledby={`${id}-title`}
    >
      <h2 id={`${id}-title`} className={styles['heading']}>
        {say({ en: 'Your signature', ar: 'توقيعكما' })}
      </h2>
      {signing ? (
        <SignaturePad
          saving={saving}
          onSave={(ink) => void save(ink)}
          onCancel={() => {
            returning.current = true;
            setSigning(false);
            setProblem(null);
          }}
        />
      ) : (
        <>
          <div className={styles['signature']}>
            {source.ink ? (
              <InkSignature
                ink={source.ink}
                label={say({ en: 'Your handwritten signature', ar: 'توقيعكما بخط اليد' })}
                className={styles['ink']}
              />
            ) : (
              <p className={styles['script']}>{source.details.couple}</p>
            )}
          </div>
          <div className={styles['actions']}>
            <button
              ref={signButton}
              type="button"
              className={editor['secondary']}
              onClick={() => {
                setSigning(true);
              }}
            >
              {source.ink
                ? say({ en: 'Sign again', ar: 'وقّع من جديد' })
                : say({ en: 'Sign by hand', ar: 'وقّع بخط اليد' })}
            </button>
            {source.ink && (
              <button
                type="button"
                className={editor['textButton']}
                aria-disabled={saving}
                onClick={() => void save(null)}
              >
                {say({ en: 'Use our names instead', ar: 'استخدم اسمينا بدلًا من التوقيع' })}
              </button>
            )}
          </div>
        </>
      )}
      {changed && !signing && hasGuests && (
        <p className={editor['hint']} role="status">
          {say({
            en: 'This signature appears on photos you send from now on. Photos you’ve already sent keep their original signature.',
            ar: 'سيظهر هذا التوقيع على الصور التي ترسلها من الآن فصاعدًا. أما الصور التي أرسلتها من قبل فتحتفظ بالتوقيع السابق.',
          })}
        </p>
      )}
      {problem && (
        <p className={editor['error']} role="alert">
          {say(problem)}
        </p>
      )}
    </section>
  );
}
