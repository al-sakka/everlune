'use client';

import { GUEST_NAME_MAX, tidyGuestName } from '@everlune/invitation-react/guest-name';
import Link from 'next/link';
import { type ReactNode, useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  createGuestAction,
  markSharedAction,
  removeGuestAction,
} from '@/app/(site)/account/invite/actions';
import editor from '@/components/editor/Editor.module.css';
import { useSay } from '@/components/language/LanguageProvider';
import { arabicCount, type Language, textDirection, type Words } from '@/lib/language';
import type { CardSource, GuestInvitation } from '@/lib/invite/card';
import { cleanGuestName } from '@/lib/invite/guest-name';
import { CardPreview } from './CardPreview';
import { GuestList } from './GuestList';
import styles from './Invite.module.css';
import { OFFLINE } from '@/lib/offline';
import { ShareGuest } from './ShareGuest';
import { SignatureSection } from './SignatureSection';
import { useGuestPhoto } from './use-guest-photo';

/**
 * Personal invitations: name a guest and watch the card take their name, sign it, then share the
 * photo with their own link. Earlier ones are kept below, ready to send again.
 */
export function InviteStudio({
  invitationId,
  slug,
  language,
  source: firstSource,
  timeZone,
  guests: firstGuests,
  invitationLink,
}: {
  readonly invitationId: string;
  readonly slug: string;
  /** The invitation's, which the card and the message are in. */
  readonly language: Language;
  readonly source: CardSource;
  /** The event's: dates read the same on the server and on every device. */
  readonly timeZone: string;
  readonly guests: readonly GuestInvitation[];
  readonly invitationLink: ReactNode;
}) {
  const say = useSay();
  const id = useId();
  const [guests, setGuests] = useState(firstGuests);
  const [code, setCode] = useState<string | null>(null);
  /** Counts the times an invitation was brought up, the open one included. */
  const [opened, setOpened] = useState(0);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [problem, setProblem] = useState<Words | null>(null);
  const [existed, setExisted] = useState(false);
  /** The invitation whose name is being put right: the new one takes its place. */
  const [fixing, setFixing] = useState<GuestInvitation | null>(null);
  const [source, setSource] = useState(firstSource);
  const [signing, setSigning] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const maker = useRef<HTMLDivElement>(null);
  /** The form is coming back: its field takes the focus as soon as it is on the page. */
  const asking = useRef(false);

  const guest = guests.find((item) => item.code === code) ?? null;
  const typed = tidyGuestName(name);
  const shownName = guest?.name ?? typed;
  const over = typed.length - GUEST_NAME_MAX;

  useEffect(() => {
    if (!asking.current || !input.current) return;
    asking.current = false;
    input.current.focus();
  });

  // On phones the card moves above the actions, so the seal is pressed in full view.
  // (On wide screens they are side by side, and the wrapper has no box of its own to scroll to.)
  useEffect(() => {
    if (opened === 0) return;
    const box = maker.current;
    const target = box?.getClientRects().length ? box : box?.firstElementChild;
    target?.scrollIntoView({ block: 'nearest' });
  }, [opened]);

  const onSaved = useCallback((saved: string, stamp: string) => {
    setGuests((list) =>
      list.map((item) => (item.code === saved ? { ...item, cardStamp: stamp } : item)),
    );
  }, []);
  /** The same details keep their identity: the picture they name is loaded already. */
  const adopt = useCallback((next: CardSource) => {
    setSource((now) =>
      JSON.stringify(now.details) === JSON.stringify(next.details)
        ? { ...next, details: now.details }
        : next,
    );
  }, []);
  const photo = useGuestPhoto({
    invitationId,
    guest,
    source,
    language,
    onSaved,
    onOutdated: adopt,
  });

  const show = (next: string) => {
    setCode(next);
    setProblem(null);
    setOpened((count) => count + 1);
  };

  const create = async () => {
    if (creating) return;
    if (!cleanGuestName(name)) {
      setProblem(
        over > 0
          ? {
              en: `That is ${String(over)} ${over === 1 ? 'character' : 'characters'} too long for the card. Shorten the name.`,
              ar: `اختصر الاسم بمقدار ${arabicCount(over, { one: 'حرف واحد', two: 'حرفين', few: 'أحرف', many: 'حرفًا', other: 'حرف' })} ليظهر كاملًا على البطاقة.`,
            }
          : { en: 'Enter your guest’s name first.', ar: 'أدخل اسم ضيفك أولًا.' },
      );
      input.current?.focus();
      return;
    }
    setCreating(true);
    setProblem(null);
    try {
      const result = await createGuestAction(invitationId, name, fixing?.code);
      if (!result.ok) {
        setProblem(result.message);
        return;
      }
      setGuests((list) => [
        result.guest,
        ...list.filter((item) => item.code !== result.guest.code && item.code !== fixing?.code),
      ]);
      setExisted(result.existed && !fixing);
      setFixing(null);
      show(result.guest.code);
    } catch {
      setProblem(OFFLINE);
    } finally {
      setCreating(false);
    }
  };

  /** Back to the form: empty for another guest, or with a name to put right. */
  const ask = (wrong: GuestInvitation | null) => {
    setCode(null);
    setName(wrong?.name ?? '');
    setFixing(wrong);
    setProblem(null);
    setExisted(false);
    asking.current = true;
  };

  const markShared = (shared: string) => {
    const now = Date.now();
    setGuests((list) =>
      list.map((item) => (item.code === shared ? { ...item, sharedAt: now } : item)),
    );
    // Only a note in the list: sharing itself never waits for it, or fails with it.
    markSharedAction(invitationId, shared).catch(() => undefined);
  };

  const remove = async (gone: string): Promise<boolean> => {
    const removed = await removeGuestAction(invitationId, gone).catch(() => false);
    if (removed) {
      setGuests((list) => list.filter((item) => item.code !== gone));
      if (gone === code) setCode(null);
      if (gone === fixing?.code) setFixing(null);
    }
    return removed;
  };

  return (
    <main className={styles['page']}>
      <header className={styles['intro']}>
        <Link className={editor['textButton']} href="/account">
          {say({ en: 'My invitations', ar: 'دعواتي' })}
        </Link>
        <h1 className={editor['welcomeTitle']}>
          {say({ en: 'Personal invitations', ar: 'دعوات باسم كل ضيف' })}
        </h1>
        <p className={editor['lead']}>
          {say({
            en: 'Welcome each guest by name, with a personal link, a photo addressed to them and your signature.',
            ar: 'رحّب بكل ضيف باسمه. أرسل له رابطًا خاصًا وصورة تحمل اسمه وتوقيعكما.',
          })}
        </p>
      </header>

      <div ref={maker} className={styles['maker']} data-ready={guest ? '' : undefined}>
        <section className={editor['card']}>
          {guest ? (
            <ShareGuest
              key={opened}
              guest={guest}
              slug={slug}
              couple={source.details.couple}
              language={language}
              photo={photo}
              existed={existed}
              onShared={() => {
                markShared(guest.code);
              }}
              onFix={() => {
                ask(guest);
              }}
              onAnother={() => {
                ask(null);
              }}
            />
          ) : (
            <form
              className={styles['form']}
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                void create();
              }}
            >
              <div className={editor['field']} data-invalid={problem ? '' : undefined}>
                <label className={styles['question']} htmlFor={`${id}-name`}>
                  {fixing
                    ? say({ en: 'How should the name appear?', ar: 'كيف تودّ كتابة الاسم؟' })
                    : say({ en: 'Who is it for?', ar: 'لمن هذه الدعوة؟' })}
                </label>
                <input
                  ref={input}
                  id={`${id}-name`}
                  className={editor['input']}
                  value={name}
                  dir={textDirection(name, language)}
                  placeholder={
                    { en: 'Sara, or the Haddad family', ar: 'سارة، أو عائلة حداد' }[language]
                  }
                  autoComplete="off"
                  autoCapitalize="words"
                  enterKeyHint="go"
                  aria-invalid={problem ? true : undefined}
                  aria-describedby={`${id}-${problem ? 'problem' : 'hint'}`}
                  onChange={(event) => {
                    setName(event.target.value);
                    setProblem(null);
                  }}
                />
                {problem ? (
                  <p id={`${id}-problem`} className={editor['error']} role="alert">
                    {say(problem)}
                  </p>
                ) : (
                  <p id={`${id}-hint`} className={editor['hint']}>
                    {fixing
                      ? say({
                          en: 'We sign a new invitation with this name. The earlier link then opens the invitation without a name.',
                          ar: 'سننشئ دعوة جديدة بهذا الاسم. سيفتح الرابط السابق الدعوة العامة دون اسم الضيف.',
                        })
                      : typed.length > GUEST_NAME_MAX - 10
                        ? say({
                            en: `${String(typed.length)} of ${String(GUEST_NAME_MAX)} characters`,
                            ar: `${String(typed.length)} من ${String(GUEST_NAME_MAX)} حرفًا`,
                          })
                        : say({
                            en: 'Write it as you would on an envelope.',
                            ar: 'اكتب الاسم كما تودّ أن يظهر على الظرف.',
                          })}
                  </p>
                )}
              </div>
              <button type="submit" className={editor['primary']} aria-disabled={creating}>
                {creating
                  ? say({ en: 'Signing…', ar: 'جارٍ التوقيع…' })
                  : say({ en: 'Sign and create', ar: 'وقّع وأنشئ الدعوة' })}
              </button>
              {fixing ? (
                <button
                  type="button"
                  className={editor['textButton']}
                  aria-disabled={creating}
                  onClick={() => {
                    if (creating) return;
                    setFixing(null);
                    show(fixing.code);
                  }}
                >
                  {say({ en: 'Keep it as it was', ar: 'الاحتفاظ بالاسم الحالي' })}
                </button>
              ) : (
                !source.ink && (
                  <p className={editor['hint']}>
                    {say({
                      en: 'Signed with your names in script, or',
                      ar: 'تحمل الدعوة اسميكما بخط أنيق، أو',
                    })}{' '}
                    <button
                      type="button"
                      className={editor['textButton']}
                      onClick={() => {
                        setSigning(true);
                      }}
                    >
                      {say({ en: 'sign by hand', ar: 'وقّع بخط يدك' })}
                    </button>
                  </p>
                )
              )}
            </form>
          )}
        </section>

        <div className={styles['preview']}>
          <CardPreview
            source={source}
            assets={photo.assets}
            language={language}
            name={shownName}
            number={guest?.number ?? null}
          />
        </div>
      </div>

      <SignatureSection
        invitationId={invitationId}
        source={source}
        signing={signing}
        setSigning={setSigning}
        hasGuests={guests.length > 0}
        onChange={adopt}
      />

      <GuestList
        guests={guests}
        selected={code}
        stamp={source.stamp}
        timeZone={timeZone}
        onOpen={(next) => {
          setExisted(false);
          setFixing(null);
          show(next);
        }}
        onRemove={remove}
      />
      <p className={styles['general']}>{invitationLink}</p>
    </main>
  );
}
