import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Brand } from '@/components/Brand';
import styles from '@/components/editor/Editor.module.css';
import { LabelledLink } from '@/components/language/LabelledLink';
import { LanguageSwitch } from '@/components/language/LanguageSwitch';
import { T } from '@/components/language/LanguageProvider';
import { AccountMenu } from '@/components/AccountMenu';
import { SignInSettings } from '@/components/SignInSettings';
import { currentDraft, editingClosed } from '@/lib/editor/edit-rules';
import { coupleNames } from '@/lib/editor/to-invitation';
import { listTransfers, mayApprove } from '@/lib/server/instapay';
import { listInvitations } from '@/lib/server/invitations';
import { totalsByInvitation } from '@/lib/server/rsvps';
import { arabicCount, dateFormat, inBoth, type Words } from '@/lib/language';
import { titled } from '@/lib/server/language';
import { getPlatform } from '@/lib/server/platform';
import { currentUser, thisDeviceUntil } from '@/lib/server/request';

export const generateMetadata = titled(
  { en: 'My invitations', ar: 'دعواتي' },
  {
    robots: { index: false, follow: false },
  },
);

const formatDay = (day: Date) =>
  inBoth((language) => dateFormat(language, { dateStyle: 'long', timeZone: 'UTC' }).format(day));

const formatDate = (date: string): Words => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { en: 'Date to be set', ar: 'لم يُحدّد بعد' };
  return formatDay(new Date(`${date}T00:00:00Z`));
};

const UNTITLED = { en: 'Untitled invitation', ar: 'دعوة بلا عنوان' };

const COMING = {
  one: 'ضيف واحد سيحضر',
  two: 'ضيفان سيحضران',
  few: 'ضيوف سيحضرون',
  many: 'ضيفًا أكّدوا حضورهم',
  other: 'ضيف أكّدوا حضورهم',
};

export default async function AccountPage() {
  const user = await currentUser();
  if (!user) redirect('/sign-in?next=/account');
  const { db } = await getPlatform();
  const [invitations, totals, remembered, transfers] = await Promise.all([
    listInvitations(db, user.id),
    totalsByInvitation(db, user.id),
    thisDeviceUntil(db, user.id),
    mayApprove(user) ? listTransfers(db) : null,
  ]);

  // eslint-disable-next-line react-hooks/purity -- rendered per request, on the server
  const now = Date.now();

  return (
    <div className={styles['studio']}>
      <header className={styles['header']} data-glide="header">
        <Brand />
        <span className={styles['headerTitle']} />
        <LanguageSwitch glide />
        <AccountMenu signOutOnly />
      </header>
      <main className={styles['welcome']}>
        <h1 className={styles['welcomeTitle']}>
          <T en="My invitations" ar="دعواتي" />
        </h1>
        <p className={styles['context']}>
          <bdi>{user.name ?? user.email}</bdi>
        </p>
        {invitations.length === 0 ? (
          <p className={styles['lead']}>
            <T
              en="Your first invitation will appear here."
              ar="ستظهر دعوتك الأولى هنا بعد إنشائها."
            />
          </p>
        ) : (
          <ul className={styles['invitationList']}>
            {invitations.map((invitation) => {
              const draft = currentDraft(invitation, now);
              const closed = editingClosed(invitation, now);
              const replies = totals.get(invitation.id);
              const names = coupleNames(draft);
              const live = invitation.publishedAt !== null && invitation.slug !== null;
              return (
                <li key={invitation.id} className={styles['invitationItem']}>
                  <div className={styles['invitationHead']}>
                    <div>
                      <p className={styles['invitationNames']}>
                        {names ? <bdi>{names}</bdi> : <T {...UNTITLED} />}
                      </p>
                      <p className={styles['invitationMeta']}>
                        <span className={styles['status']} data-live={live ? '' : undefined}>
                          {live ? <T en="Live" ar="منشورة" /> : <T en="Draft" ar="مسودة" />}
                        </span>
                        <span>
                          <T {...formatDate(draft.event.date)} />
                        </span>
                        {replies && (
                          <span>
                            <T
                              en={`${String(replies.coming)} ${replies.coming === 1 ? 'guest' : 'guests'} coming`}
                              ar={
                                replies.coming === 0
                                  ? 'لم يؤكّد أحد حضوره بعد'
                                  : arabicCount(replies.coming, COMING)
                              }
                            />
                          </span>
                        )}
                      </p>
                    </div>
                    {/* One link on every card; it says so when editing is closed. */}
                    <LabelledLink
                      className={styles['edit']}
                      data-closed={closed ? '' : undefined}
                      href={`/create/${invitation.id}`}
                      label={{
                        en: `${closed ? 'Editing closed' : 'Edit'}: ${names || UNTITLED.en}`,
                        ar: `${closed ? 'انتهى التعديل' : 'تعديل'}: ${names || UNTITLED.ar}`,
                      }}
                    >
                      {closed ? (
                        <T en="Editing closed" ar="انتهى التعديل" />
                      ) : (
                        <T en="Edit" ar="تعديل" />
                      )}
                    </LabelledLink>
                  </div>
                  {live && (
                    <div className={styles['invitationActions']}>
                      <Link className={styles['primary']} href={`/account/invite/${invitation.id}`}>
                        <T en="Invite by name" ar="ادعُ ضيفًا باسمه" />
                      </Link>
                      <Link
                        className={styles['secondary']}
                        href={`/account/guests/${invitation.id}`}
                      >
                        <T en="Guests" ar="الضيوف" />
                      </Link>
                      <Link
                        className={styles['secondary']}
                        href={`/i/${invitation.slug}`}
                        target="_blank"
                      >
                        <T en="Open" ar="افتح" />
                      </Link>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <Link className={styles['secondary']} href="/checkout" prefetch={false}>
          <T en="Create a new invitation" ar="أنشئ دعوة جديدة" />
        </Link>
        {transfers && (
          <Link className={styles['secondary']} href="/account/payments" prefetch={false}>
            <T
              en={`InstaPay payments (${String(transfers.waiting.length)} to check)`}
              ar={`مدفوعات InstaPay (${String(transfers.waiting.length)} للمراجعة)`}
            />
          </Link>
        )}
        <SignInSettings {...(remembered ? { until: formatDay(new Date(remembered)) } : {})} />
      </main>
    </div>
  );
}
