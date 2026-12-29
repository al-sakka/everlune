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
import type { CardSource, GuestInvitation } from '@/lib/invite/card';
import { cleanGuestName } from '@/lib/invite/guest-name';
import { CardPreview } from './CardPreview';
import { GuestList } from './GuestList';
import styles from './Invite.module.css';
import { OFFLINE } from './messages';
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
  source: firstSource,
  timeZone,
  guests: firstGuests,
  invitationLink,
}: {
  readonly invitationId: string;
  readonly slug: string;
  readonly source: CardSource;
  /** The event's: dates read the same on the server and on every device. */
  readonly timeZone: string;
  readonly guests: readonly GuestInvitation[];
  readonly invitationLink: ReactNode;
}) {
  const id = useId();
  const [guests, setGuests] = useState(firstGuests);
  const [code, setCode] = useState<string | null>(null);
  /** Counts the times an invitation was brought up, the open one included. */
  const [opened, setOpened] = useState(0);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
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
  const photo = useGuestPhoto({ invitationId, guest, source, onSaved, onOutdated: adopt });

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
          ? `That is ${String(over)} ${over === 1 ? 'character' : 'characters'} too long for the card. Shorten the name.`
          : 'Enter your guest’s name first.',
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
          My invitations
        </Link>
        <h1 className={editor['welcomeTitle']}>Personal invitations</h1>
        <p className={editor['lead']}>
          Give each guest an invitation made out to them: their own link, a photo with their name,
          and your signature.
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
                  {fixing ? 'What should it say?' : 'Who is it for?'}
                </label>
                <input
                  ref={input}
                  id={`${id}-name`}
                  className={editor['input']}
                  value={name}
                  dir="auto"
                  placeholder="Sara, or the Haddad family"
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
                    {problem}
                  </p>
                ) : (
                  <p id={`${id}-hint`} className={editor['hint']}>
                    {fixing
                      ? 'We sign a new invitation with this name. The earlier link then opens the invitation without a name.'
                      : typed.length > GUEST_NAME_MAX - 10
                        ? `${String(typed.length)} of ${String(GUEST_NAME_MAX)} characters`
                        : 'Write it as you would on an envelope.'}
                  </p>
                )}
              </div>
              <button type="submit" className={editor['primary']} aria-disabled={creating}>
                {creating ? 'Signing…' : 'Sign and create'}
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
                  Keep it as it was
                </button>
              ) : (
                !source.ink && (
                  <p className={editor['hint']}>
                    Signed with your names in script, or{' '}
                    <button
                      type="button"
                      className={editor['textButton']}
                      onClick={() => {
                        setSigning(true);
                      }}
                    >
                      sign by hand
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
