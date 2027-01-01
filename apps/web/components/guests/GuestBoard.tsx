'use client';

import { useRouter } from 'next/navigation';
import {
  type CSSProperties,
  useEffect,
  useMemo,
  useOptimistic,
  useState,
  useSyncExternalStore,
  useTransition,
} from 'react';
import { deleteReplyAction } from '@/app/(site)/account/guests/actions';
import { useSay } from '@/components/language/LanguageProvider';
import { internationalPhone } from '@/lib/editor/to-invitation';
import { arabicCount, arabicNoun, inBoth, type Words } from '@/lib/language';
import styles from './Guests.module.css';

export interface GuestReply {
  readonly id: string;
  readonly name: string;
  readonly attending: boolean;
  readonly guests: number;
  readonly phone: string | null;
  readonly note: string | null;
  readonly updatedAt: number;
}

type Filter = 'all' | 'coming' | 'declined';
type Sort = 'recent' | 'name' | 'size';

/** How often the list checks for new replies while it is on screen. */
const REFRESH_MS = 20_000;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => Array.from(part)[0]?.toUpperCase() ?? '')
    // A zero-width non-joiner keeps Arabic initials as two letters rather than one joined word.
    .join('\u200c');

const relative = (then: number, now: number): Words => {
  const seconds = Math.round((then - now) / 1000);
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ['day', 86_400],
    ['hour', 3600],
    ['minute', 60],
  ];
  for (const [unit, size] of steps) {
    if (Math.abs(seconds) >= size) {
      return inBoth((language) =>
        new Intl.RelativeTimeFormat(language === 'ar' ? 'ar-EG-u-nu-latn' : 'en', {
          numeric: 'auto',
        }).format(Math.round(seconds / size), unit),
      );
    }
  }
  return { en: 'just now', ar: 'الآن' };
};

const PEOPLE = { one: 'شخص واحد', two: 'شخصان', few: 'أشخاص', many: 'شخصًا', other: 'شخص' };
const REPLIES = { one: 'رد واحد', two: 'ردّان', few: 'ردود', many: 'ردًا', other: 'رد' };

const people = (count: number): Words => ({
  en: `${String(count)} ${count === 1 ? 'person' : 'people'}`,
  ar: arabicCount(count, PEOPLE),
});

/**
 * The couple's guest list: how many people are coming and who, from the replies guests send
 * in the invitation. Totals first, then a searchable, filterable list (cards on phones, aligned
 * rows on larger screens) with one-tap calls and WhatsApp messages, a spreadsheet export and
 * removal of stray replies. It refreshes itself while open, so new replies simply appear.
 */
const MINUTE_MS = 60_000;
const subscribeMinute = (onChange: () => void) => {
  const timer = setInterval(onChange, MINUTE_MS);
  return () => {
    clearInterval(timer);
  };
};
/** The current time, rounded down to the minute so repeated reads agree. */
const currentMinute = () => Math.floor(Date.now() / MINUTE_MS) * MINUTE_MS;
const noClock = () => null;

export function GuestBoard({
  invitationId,
  names,
  date,
  link,
  collecting,
  dialCode,
  replies,
}: {
  readonly invitationId: string;
  /** Empty until they are written. */
  readonly names: string;
  readonly date: Words | null;
  /** The live invitation's path, once published. */
  readonly link: string | null;
  /** False when the couple turned replies off in the editor. */
  readonly collecting: boolean;
  readonly dialCode: string;
  readonly replies: readonly GuestReply[];
}) {
  const say = useSay();
  const router = useRouter();
  const [, startRefresh] = useTransition();
  const [removing, startRemoving] = useTransition();
  const [shown, removeShown] = useOptimistic(replies, (list, id: string) =>
    list.filter((reply) => reply.id !== id),
  );
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('recent');
  const [confirming, setConfirming] = useState<string | null>(null);
  // Times are relative to the viewer's clock: unknown on the server, ticking each minute.
  const now = useSyncExternalStore(subscribeMinute, currentMinute, noClock);
  const [copied, setCopied] = useState(false);

  // New replies appear on their own while the page is open and visible.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') {
        startRefresh(() => {
          router.refresh();
        });
      }
    };
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [router]);

  const totals = useMemo(
    () =>
      shown.reduce(
        (sum, reply) => ({
          coming: sum.coming + (reply.attending ? reply.guests : 0),
          accepted: sum.accepted + (reply.attending ? 1 : 0),
          declined: sum.declined + (reply.attending ? 0 : 1),
        }),
        { coming: 0, accepted: 0, declined: 0 },
      ),
    [shown],
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = shown.filter(
      (reply) =>
        (filter === 'all' || (filter === 'coming') === reply.attending) &&
        (!needle ||
          reply.name.toLowerCase().includes(needle) ||
          (reply.phone ?? '').replace(/\s/g, '').includes(needle.replace(/\s/g, '')) ||
          (reply.note ?? '').toLowerCase().includes(needle)),
    );
    return list.sort((a, b) => {
      if (sort === 'name') return a.name.localeCompare(b.name);
      if (sort === 'size') return b.guests - a.guests || a.name.localeCompare(b.name);
      return b.updatedAt - a.updatedAt;
    });
  }, [shown, query, filter, sort]);

  const remove = (id: string) => {
    setConfirming(null);
    startRemoving(async () => {
      removeShown(id);
      await deleteReplyAction(invitationId, id);
      router.refresh();
    });
  };

  const share = async () => {
    if (!link) return;
    const url = new URL(link, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      window.prompt(say({ en: 'Copy your invitation link', ar: 'انسخ رابط دعوتك' }), url);
    }
  };

  const total = shown.length;
  const acceptedShare = total === 0 ? 0 : (totals.accepted / total) * 100;
  const filters: { value: Filter; label: Words; count: number }[] = [
    { value: 'all', label: { en: 'All', ar: 'الكل' }, count: total },
    { value: 'coming', label: { en: 'Coming', ar: 'سيحضرون' }, count: totals.accepted },
    { value: 'declined', label: { en: 'Not coming', ar: 'اعتذروا' }, count: totals.declined },
  ];

  // A draft has no link yet, so nobody can reply.
  const live = collecting && link !== null;

  return (
    <main className={styles['board']} aria-busy={removing || undefined}>
      <section className={styles['hero']} aria-labelledby="guests-title">
        <h1 id="guests-title" className={styles['title']}>
          {names ? <bdi>{names}</bdi> : say({ en: 'Your wedding', ar: 'زفافكما' })}
        </h1>
        {date && <p className={styles['date']}>{say(date)}</p>}
        <p className={styles['context']}>
          {live && <span className={styles['liveDot']} aria-hidden="true" />}
          {say({ en: 'Guest list', ar: 'قائمة الضيوف' })}
          {live && say({ en: ' · Live', ar: ' · مباشر' })}
        </p>
      </section>

      <section className={styles['stats']} aria-label={say({ en: 'Totals', ar: 'الأعداد' })}>
        <div className={styles['statMain']}>
          <span className={styles['statValue']} aria-live="polite">
            {totals.coming}
          </span>
          <span className={styles['statLabel']}>
            {say({
              en: totals.coming === 1 ? 'guest coming' : 'guests coming',
              ar: 'عدد الضيوف الذين أكّدوا حضورهم',
            })}
          </span>
          {total > 0 && (
            <span
              className={styles['ratio']}
              role="img"
              aria-label={say({
                en: `${String(totals.accepted)} of ${String(total)} replies are yeses`,
                ar: `ردود تأكيد الحضور: ${String(totals.accepted)} من ${String(total)}`,
              })}
            >
              <span
                className={styles['ratioFill']}
                style={{ '--rest': `${String(100 - acceptedShare)}%` } as CSSProperties}
              />
            </span>
          )}
        </div>
        <div className={styles['stat']}>
          <span className={styles['statValue']}>{total}</span>
          <span className={styles['statLabel']}>
            {say({ en: total === 1 ? 'reply' : 'replies', ar: arabicNoun(total, REPLIES) })}
          </span>
        </div>
        <div className={styles['stat']}>
          <span className={styles['statValue']} data-tone="ok">
            {totals.accepted}
          </span>
          <span className={styles['statLabel']}>{say({ en: 'accepted', ar: 'قبول' })}</span>
        </div>
        <div className={styles['stat']}>
          <span className={styles['statValue']} data-tone="muted">
            {totals.declined}
          </span>
          <span className={styles['statLabel']}>{say({ en: 'declined', ar: 'اعتذار' })}</span>
        </div>
      </section>

      {!collecting && (
        <p className={styles['notice']}>
          {say({
            en: 'Replies are turned off for this invitation. Turn on “Ask guests to reply” in the editor to collect them.',
            ar: 'استقبال الردود متوقّف لهذه الدعوة. فعّل خيار «اطلب من الضيوف الرد» في المحرّر لبدء استقبالها.',
          })}
        </p>
      )}

      {total === 0 ? (
        <section className={styles['empty']} aria-labelledby="guests-empty">
          <span className={styles['emptyIcon']} aria-hidden="true">
            <svg viewBox="0 0 24 24" focusable="false">
              <path d="M3 7.5 12 13l9-5.5M4.5 5h15A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5v-11A1.5 1.5 0 0 1 4.5 5Z" />
            </svg>
          </span>
          <h2 id="guests-empty" className={styles['emptyTitle']}>
            {say({ en: 'No replies yet', ar: 'لم تصل أي ردود بعد' })}
          </h2>
          <p className={styles['emptyText']}>
            {link
              ? say({
                  en: 'Share your invitation. Each reply appears here the moment a guest sends it.',
                  ar: 'أرسل الدعوة إلى ضيوفك. سيظهر كل رد هنا فور وصوله.',
                })
              : say({
                  en: 'Publish your invitation and share its link. Replies appear here as guests send them.',
                  ar: 'انشر الدعوة وشارك رابطها. ستظهر ردود ضيوفك هنا فور وصولها.',
                })}
          </p>
          {link && (
            <div className={styles['emptyActions']}>
              <button type="button" className={styles['primary']} onClick={() => void share()}>
                {copied
                  ? say({ en: 'Link copied', ar: 'تم نسخ الرابط' })
                  : say({ en: 'Copy invitation link', ar: 'انسخ رابط الدعوة' })}
              </button>
              <a className={styles['secondary']} href={link} target="_blank" rel="noreferrer">
                {say({ en: 'Open invitation', ar: 'افتح الدعوة' })}
              </a>
            </div>
          )}
        </section>
      ) : (
        <section className={styles['listSection']} aria-labelledby="guests-list">
          <h2 id="guests-list" className={styles['hidden']}>
            {say({ en: 'Replies', ar: 'الردود' })}
          </h2>
          <div className={styles['toolbar']}>
            <label className={styles['search']}>
              <span className={styles['hidden']}>
                {say({
                  en: 'Search names, phones or notes',
                  ar: 'ابحث بالاسم أو رقم الهاتف أو الملاحظة',
                })}
              </span>
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="m20 20-4.2-4.2M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14Z" />
              </svg>
              <input
                type="search"
                value={query}
                placeholder={say({ en: 'Search guests', ar: 'ابحث عن ضيف' })}
                enterKeyHint="search"
                onChange={(event) => {
                  setQuery(event.target.value);
                }}
              />
            </label>
            <div
              className={styles['filters']}
              role="group"
              aria-label={say({ en: 'Show', ar: 'اعرض' })}
            >
              {filters.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className={styles['filter']}
                  aria-pressed={filter === item.value}
                  onClick={() => {
                    setFilter(item.value);
                  }}
                >
                  {say(item.label)} <span className={styles['filterCount']}>{item.count}</span>
                </button>
              ))}
            </div>
            <div className={styles['tools']}>
              <label className={styles['sort']}>
                <span className={styles['hidden']}>{say({ en: 'Sort by', ar: 'الترتيب' })}</span>
                <select
                  value={sort}
                  onChange={(event) => {
                    setSort(event.target.value as Sort);
                  }}
                >
                  <option value="recent">{say({ en: 'Newest first', ar: 'الأحدث أولًا' })}</option>
                  <option value="name">{say({ en: 'Name A–Z', ar: 'الاسم أبجديًا' })}</option>
                  <option value="size">{say({ en: 'Largest parties', ar: 'الأكثر عددًا' })}</option>
                </select>
              </label>
              <a
                className={styles['export']}
                href={`/account/guests/${invitationId}/guests.csv`}
                download
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14" />
                </svg>
                {say({ en: 'Export', ar: 'تصدير' })}
              </a>
            </div>
          </div>

          <div className={styles['columns']} aria-hidden="true">
            <span>{say({ en: 'Guest', ar: 'الضيف' })}</span>
            <span>{say({ en: 'Reply', ar: 'الرد' })}</span>
            <span>{say({ en: 'People', ar: 'العدد' })}</span>
            <span>{say({ en: 'Contact', ar: 'التواصل' })}</span>
            <span />
          </div>

          {visible.length === 0 ? (
            <p className={styles['noMatch']} role="status">
              {say({ en: 'No replies match.', ar: 'لا توجد ردود تطابق بحثك.' })}
            </p>
          ) : (
            <ul className={styles['list']}>
              {visible.map((reply) => {
                const phone = reply.phone ? internationalPhone(dialCode, reply.phone) : null;
                return (
                  <li
                    key={reply.id}
                    className={styles['row']}
                    data-attending={reply.attending || undefined}
                    data-confirming={confirming === reply.id || undefined}
                  >
                    <div className={styles['who']}>
                      <span className={styles['avatar']} aria-hidden="true">
                        {initials(reply.name) || '·'}
                      </span>
                      <div className={styles['whoText']}>
                        <p className={styles['name']} dir="auto">
                          {reply.name}
                        </p>
                        <p className={styles['when']}>
                          {now === null ? '\u00a0' : say(relative(reply.updatedAt, now))}
                        </p>
                      </div>
                    </div>
                    <span className={styles['badge']}>
                      {reply.attending
                        ? say({ en: 'Coming', ar: 'سيحضر' })
                        : say({ en: 'Not coming', ar: 'اعتذر' })}
                    </span>
                    <span className={styles['party']}>
                      {reply.attending ? (
                        <>
                          <strong>{reply.guests}</strong>
                          <span className={styles['partyUnit']}>
                            {' '}
                            {say({
                              en: reply.guests === 1 ? 'person' : 'people',
                              ar: arabicNoun(reply.guests, PEOPLE),
                            })}
                          </span>
                        </>
                      ) : (
                        <span className={styles['partyNone']} aria-hidden="true">
                          —
                        </span>
                      )}
                    </span>
                    <span className={styles['contact']}>
                      {phone ? (
                        <>
                          <a
                            className={styles['iconLink']}
                            href={`tel:${phone}`}
                            aria-label={say({
                              en: `Call ${reply.name}`,
                              ar: `اتصل بـ ${reply.name}`,
                            })}
                          >
                            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                              <path d="M5 4h3l1.5 4-2 1.3a11 11 0 0 0 5.2 5.2l1.3-2 4 1.5v3a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2Z" />
                            </svg>
                          </a>
                          <a
                            className={styles['iconLink']}
                            href={`https://wa.me/${phone.slice(1)}`}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={say({
                              en: `WhatsApp ${reply.name}`,
                              ar: `راسل ${reply.name} على واتساب`,
                            })}
                          >
                            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                              <path d="M4 20l1.3-3.9A8 8 0 1 1 8 19Z" />
                              <path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-1.8-1.8l.8-1-1-2Z" />
                            </svg>
                          </a>
                          <span className={styles['phone']} dir="ltr">
                            {reply.phone}
                          </span>
                        </>
                      ) : (
                        <span className={styles['partyNone']} aria-hidden="true">
                          —
                        </span>
                      )}
                    </span>
                    <span className={styles['rowActions']}>
                      {confirming === reply.id ? (
                        <span className={styles['confirm']}>
                          <button
                            type="button"
                            className={styles['danger']}
                            onClick={() => {
                              remove(reply.id);
                            }}
                          >
                            {say({ en: 'Remove', ar: 'احذف' })}
                          </button>
                          <button
                            type="button"
                            className={styles['plain']}
                            onClick={() => {
                              setConfirming(null);
                            }}
                          >
                            {say({ en: 'Keep', ar: 'الاحتفاظ بالرد' })}
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          className={styles['iconButton']}
                          aria-label={say({
                            en: `Remove ${reply.name}’s reply`,
                            ar: `احذف رد ${reply.name}`,
                          })}
                          onClick={() => {
                            setConfirming(reply.id);
                          }}
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                            <path d="M5 7h14M10 7V5h4v2m-7 0 1 12h8l1-12" />
                          </svg>
                        </button>
                      )}
                    </span>
                    {reply.note && (
                      <p className={styles['note']} dir="auto">
                        {reply.note}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <p className={styles['footnote']} role="status">
            {visible.length === total
              ? say({
                  en: `${people(totals.coming).en} coming from ${String(total)} ${total === 1 ? 'reply' : 'replies'}.`,
                  ar: `الحضور المتوقع: ${people(totals.coming).ar}. عدد الردود: ${String(total)}.`,
                })
              : say({
                  en: `Showing ${String(visible.length)} of ${String(total)} replies.`,
                  ar: `الردود المعروضة: ${String(visible.length)} من ${String(total)}.`,
                })}
          </p>
        </section>
      )}
    </main>
  );
}
