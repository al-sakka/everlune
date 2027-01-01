'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { checkSlugAction, publishAction, suggestSlugAction } from '@/app/(site)/create/actions';
import { type StepId, STEPS } from '@/lib/editor/steps';
import { NAME_EDIT_DAYS } from '@/lib/editor/edit-rules';
import { slugFromNames } from '@/lib/editor/slug';
import { coupleNames, displayNameOf } from '@/lib/editor/to-invitation';
import { errorsByStep } from '@/lib/editor/validate';
import { useSay } from '@/components/language/LanguageProvider';
import { arabicCount, type Language, type Words } from '@/lib/language';
import { MOOD_LABELS, templateInfo } from '@/lib/showcase-templates';
import { AlertIcon, CheckIcon } from '../icons';
import { Card, Toggle } from './fields';
import { fieldId, useEditor } from './state';
import { PortraitMoment, PortraitStatus } from './PortraitStatus';
import styles from './Editor.module.css';

interface ReviewProps {
  readonly email: string;
  readonly publishedSlug: string | null;
  readonly goTo: (step: StepId, field?: string) => void;
}

const noSubscribe = () => () => undefined;

type SlugState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'checking' }
  | { readonly kind: 'ok' }
  | { readonly kind: 'error'; readonly message: Words };

export function ReviewStep({ email, publishedSlug, goTo }: ReviewProps) {
  const say = useSay();
  const { id, draft, errors, revealAll, flush, followPortrait, nameRules } = useEditor();
  // A link from the names straight away, so the field is never blank while the server finds a
  // free one (slow networks, a sleeping phone): the server's suggestion replaces it unless the
  // couple has started typing their own.
  const [slug, setSlug] = useState(
    () => publishedSlug ?? slugFromNames([displayNameOf(draft.bride), displayNameOf(draft.groom)]),
  );
  const typed = useRef(false);
  const [slugState, setSlugState] = useState<SlugState>({ kind: 'idle' });
  const [publishing, setPublishing] = useState(false);
  const [problem, setProblem] = useState<Words | null>(null);
  const [live, setLive] = useState<string | null>(null);
  const origin = useSyncExternalStore(
    noSubscribe,
    () => window.location.origin,
    () => '',
  );
  const checklist = useRef<HTMLDivElement>(null);
  const grouped = errorsByStep(errors);

  // Suggest a link from the couple's names the first time the step opens.
  useEffect(() => {
    if (publishedSlug) return;
    let cancelled = false;
    const suggest = async () => {
      await flush();
      const result = await suggestSlugAction(id);
      if (cancelled || typed.current) return;
      if (result.ok) {
        setSlug(result.slug);
        setSlugState({ kind: 'ok' });
      } else {
        setSlugState({ kind: 'checking' });
      }
    };
    // No answer (offline, a dropped request): check the link from the names instead.
    suggest().catch(() => {
      if (!cancelled && !typed.current) setSlugState({ kind: 'checking' });
    });
    return () => {
      cancelled = true;
    };
  }, [id, publishedSlug, flush]);

  // Check availability as they type.
  const onSlugChange = (value: string) => {
    const next = value
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-{2,}/g, '-');
    typed.current = true;
    setSlug(next);
    setSlugState({ kind: 'checking' });
  };
  useEffect(() => {
    if (publishedSlug || slugState.kind !== 'checking') return;
    let stale = false;
    const timer = setTimeout(() => {
      checkSlugAction(id, slug.replace(/^-|-$/g, ''))
        .then((result) => {
          if (stale) return;
          setSlugState(result.ok ? { kind: 'ok' } : { kind: 'error', message: result.message });
        })
        // Offline for a moment: publishing checks the link again, so do not hold it back.
        .catch(() => {
          if (!stale) setSlugState({ kind: 'idle' });
        });
    }, 400);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [id, slug, slugState.kind, publishedSlug]);

  const publish = async () => {
    setProblem(null);
    revealAll();
    if (Object.keys(errors).length > 0) {
      checklist.current?.focus();
      checklist.current?.scrollIntoView({ block: 'start' });
      return;
    }
    setPublishing(true);
    try {
      if (!(await flush())) {
        setProblem({
          en: 'We could not save your latest changes. Check your connection and try again.',
          ar: 'تعذّر حفظ تعديلاتك الأخيرة. تحقّق من اتصالك وحاول مجددًا.',
        });
        return;
      }
      const result = await publishAction(id, slug.replace(/^-|-$/g, ''));
      if (result.ok) {
        followPortrait(result.portrait);
        setLive(result.url);
        return;
      }
      if (result.reason === 'slug') setSlugState({ kind: 'error', message: result.message });
      else if (result.reason === 'invalid')
        setProblem({
          en: 'A few details still need attention. See the list above.',
          ar: 'بقيت بعض التفاصيل للمراجعة. ستجدها في القائمة أعلاه.',
        });
      else setProblem(result.message);
    } catch {
      setProblem({
        en: 'Something went wrong. Check your connection and try again.',
        ar: 'حدث خطأ. تحقّق من اتصالك وحاول مجددًا.',
      });
    } finally {
      setPublishing(false);
    }
  };

  if (live) {
    return (
      <Published
        url={`${origin}${live}`}
        names={coupleNames(draft)}
        language={draft.language}
        inviteHref={`/account/invite/${id}`}
        guestsHref={draft.rsvp.method === 'form' ? `/account/guests/${id}` : null}
        onKeepEditing={() => {
          setLive(null);
        }}
      />
    );
  }

  const recommendations: { step: StepId; text: Words; done: boolean }[] = [
    {
      step: 'photos',
      text: { en: 'A photo together for the opening', ar: 'صورة تجمعكما في بداية الدعوة' },
      done: Boolean(draft.hero.photo),
    },
    {
      step: 'photos',
      text: { en: 'A portrait of each of you', ar: 'صورة لكلّ منكما' },
      done: Boolean(draft.couple.bridePhoto && draft.couple.groomPhoto),
    },
    {
      step: 'story',
      text: { en: 'Your story', ar: 'حكايتكما' },
      done: draft.story.paragraphs.some((p) => p.trim()),
    },
    {
      step: 'details',
      text: { en: 'A gallery of favourite photos', ar: 'ألبوم صوركما المفضّلة' },
      done: draft.gallery.length > 0,
    },
  ];

  return (
    <>
      <PortraitStatus />
      <Card title={say({ en: 'Checklist', ar: 'قائمة المراجعة' })}>
        <div ref={checklist} tabIndex={-1} className={styles['checklist']} aria-live="polite">
          {STEPS.filter((step) => step.id !== 'review').map((step) => {
            const fields = grouped[step.id] ?? [];
            return (
              <div
                key={step.id}
                className={styles['checkItem']}
                data-state={fields.length > 0 ? 'issues' : 'ok'}
              >
                <span className={styles['checkIcon']} aria-hidden="true">
                  {fields.length > 0 ? <AlertIcon /> : <CheckIcon />}
                </span>
                <span className={styles['checkText']}>
                  <span className={styles['checkTitle']}>{say(step.title)}</span>
                  {step.id === 'couple' && (
                    <span className={styles['checkDetail']}>
                      {say({
                        en: `In ${draft.language === 'ar' ? 'Arabic' : 'English'}`,
                        ar: `باللغة ${draft.language === 'ar' ? 'العربية' : 'الإنجليزية'}`,
                      })}
                    </span>
                  )}
                  {step.id === 'look' && (
                    <span className={styles['checkDetail']}>
                      {say({
                        en: `${templateInfo(draft.template).name.en}, ${draft.mood}`,
                        ar: `${templateInfo(draft.template).name.ar}، ${MOOD_LABELS[draft.mood].ar}`,
                      })}
                    </span>
                  )}
                  {fields.length > 0 && (
                    <span className={styles['checkDetail']}>
                      {fields.length === 1
                        ? say(errors[fields[0] ?? ''] ?? { en: '', ar: '' })
                        : say({
                            en: `${fields.length} things to fix`,
                            ar: `${arabicCount(fields.length, { one: 'أمر واحد', two: 'أمران', few: 'أمور', many: 'أمرًا', other: 'أمر' })} للمراجعة`,
                          })}
                    </span>
                  )}
                </span>
                {fields.length > 0 && (
                  <button
                    type="button"
                    className={styles['textButton']}
                    onClick={() => {
                      goTo(step.id, fields[0]);
                    }}
                  >
                    {say({ en: 'Fix', ar: 'مراجعة' })}
                  </button>
                )}
              </div>
            );
          })}
        </div>
        {recommendations.some((r) => !r.done) && (
          <div className={styles['suggestions']}>
            <p className={styles['hint']}>
              {say({ en: 'Personal touches you can add', ar: 'تفاصيل اختيارية' })}
            </p>
            <ul>
              {recommendations
                .filter((r) => !r.done)
                .map((r) => (
                  <li key={r.text.en}>
                    <button
                      type="button"
                      className={styles['textButton']}
                      onClick={() => {
                        goTo(r.step);
                      }}
                    >
                      {say(r.text)}
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        )}
      </Card>

      <Card
        title={say({ en: 'Your link', ar: 'رابط دعوتك' })}
        description={
          publishedSlug
            ? say({
                en: 'Your invitation lives here. The link stays the same when you update it.',
                ar: 'هذا رابط دعوتك. سيبقى كما هو بعد كل تحديث.',
              })
            : say({
                en: 'Guests open your invitation here. Choose it carefully: it cannot change after publishing.',
                ar: 'اختر اسمًا للرابط بالأحرف الإنجليزية. ستشاركه مع ضيوفك، ولا يمكن تغييره بعد النشر.',
              })
        }
      >
        {publishedSlug ? (
          <p className={styles['linkFixed']} dir="ltr">
            <span>{origin.replace(/^https?:\/\//, '')}/i/</span>
            <strong>{publishedSlug}</strong>
          </p>
        ) : (
          <div
            className={styles['field']}
            data-invalid={slugState.kind === 'error' ? '' : undefined}
          >
            <label className={styles['label']} htmlFor={fieldId('slug')}>
              {say({ en: 'Invitation link', ar: 'رابط الدعوة' })}
            </label>
            <div className={styles['slugInput']} dir="ltr">
              <span aria-hidden="true">{origin.replace(/^https?:\/\//, '')}/i/</span>
              <input
                id={fieldId('slug')}
                className={styles['input']}
                value={slug}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                maxLength={48}
                aria-describedby={`${fieldId('slug')}-status`}
                aria-invalid={slugState.kind === 'error' || undefined}
                onChange={(event) => {
                  onSlugChange(event.target.value);
                }}
              />
            </div>
            <p className={styles['linkPreview']} dir="ltr" aria-hidden="true">
              {origin.replace(/^https?:\/\//, '')}/i/<strong>{slug || '…'}</strong>
            </p>
            <p
              id={`${fieldId('slug')}-status`}
              className={slugState.kind === 'error' ? styles['error'] : styles['hint']}
              aria-live="polite"
            >
              {slugState.kind === 'checking' && say({ en: 'Checking…', ar: 'جارٍ التحقق…' })}
              {slugState.kind === 'ok' &&
                slug &&
                say({ en: 'This link is available.', ar: 'هذا الرابط متاح.' })}
              {slugState.kind === 'error' && say(slugState.message)}
            </p>
          </div>
        )}
      </Card>

      <Card
        title={say({
          en: 'Feature our invitation in Everlune’s ads',
          ar: 'عرض دعوتنا في إعلانات Everlune',
        })}
      >
        <Toggle
          field="promotion"
          label={say({
            en: 'Everlune may show our invitation in its ads and social media',
            ar: 'نسمح لـ Everlune بعرض دعوتنا في إعلاناتها وعلى وسائل التواصل',
          })}
          hint={say({
            en: 'Optional. Your invitation includes your names, story and photos. Please check that you both agree and that everyone pictured agrees too. We never show your guest list or original childhood photos. Withdraw permission any time and we’ll stop using the invitation.',
            ar: 'الموافقة اختيارية وتشمل اسميكما وحكايتكما وصوركما. تأكّدا من موافقتكما وموافقة كل من يظهر في الصور. لا نعرض قائمة الضيوف أو صور الطفولة الأصلية. يمكنكما سحب الموافقة في أي وقت وسنتوقّف عندها عن استخدام الدعوة.',
          })}
        />
      </Card>

      <div className={styles['publishBar']}>
        {nameRules && !publishedSlug && (
          <p className={styles['hint']}>
            {say({
              en: `Check your names before publishing. You’ll have ${String(NAME_EDIT_DAYS)} days to correct them. Your link is permanent, and you can edit the other details until the end of your wedding day.`,
              ar: `راجع الاسمين قبل النشر. يمكنك تصحيحهما خلال ${String(NAME_EDIT_DAYS)} أيام من تاريخ النشر، وتعديل بقية التفاصيل حتى نهاية يوم الزفاف. يبقى الرابط ثابتًا.`,
            })}
          </p>
        )}
        <p className={styles['hint']}>
          {say({ en: 'Signed in as', ar: 'سجّلت الدخول باسم' })} <bdi>{email}</bdi>
        </p>
        {problem && (
          <p className={styles['error']} role="alert">
            {say(problem)}
          </p>
        )}
        <button
          type="button"
          className={`${styles['primary']} ${styles['publish']}`}
          disabled={
            publishing || slugState.kind === 'checking' || slugState.kind === 'error' || !slug
          }
          onClick={() => void publish()}
        >
          {publishing
            ? say({ en: 'Publishing…', ar: 'جارٍ النشر…' })
            : publishedSlug
              ? say({ en: 'Update invitation', ar: 'حدّث الدعوة' })
              : say({ en: 'Publish invitation', ar: 'انشر الدعوة' })}
        </button>
      </div>
    </>
  );
}

function Published({
  url,
  names,
  language,
  inviteHref,
  guestsHref,
  onKeepEditing,
}: {
  url: string;
  names: string;
  /** The invitation's, which the message that carries it is in too. */
  language: Language;
  /** Where the couple makes invitations for one guest each. */
  inviteHref: string;
  /** The couple's guest list, when guests reply in the invitation. */
  guestsHref: string | null;
  onKeepEditing: () => void;
}) {
  const say = useSay();
  const [copied, setCopied] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    heading.current?.focus({ preventScroll: true });
  }, []);
  const message = {
    en: `${names ? `${names} are getting married! ` : ''}Here is our invitation: ${url}`,
    ar: `${names ? `زفاف ${names}! ` : ''}يسعدنا أن تشاركونا فرحتنا. افتحوا دعوتكم هنا: ${url}`,
  }[language];
  const copy = async () => {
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
  const canShare = typeof navigator !== 'undefined' && 'share' in navigator;
  return (
    <section className={styles['published']} aria-labelledby="published-title">
      <div className={styles['moon']} aria-hidden="true" />
      <h2 id="published-title" ref={heading} tabIndex={-1} className={styles['publishedTitle']}>
        {say({ en: 'Your invitation is live', ar: 'نُشرت دعوتك' })}
      </h2>
      <PortraitMoment names={names} />
      <p className={styles['lead']}>
        {say({
          en: 'Send this link to your guests. They’ll see your latest changes each time you publish.',
          ar: 'شارك الرابط مع ضيوفك. ستظهر لهم التعديلات على الرابط نفسه فور نشرها.',
        })}
      </p>
      <div className={styles['linkBox']}>
        <a href={url} target="_blank" rel="noreferrer" className={styles['linkText']} dir="ltr">
          {url.replace(/^https?:\/\//, '')}
        </a>
        <button type="button" className={styles['secondary']} onClick={() => void copy()}>
          {copied
            ? say({ en: 'Copied', ar: 'تم النسخ' })
            : say({ en: 'Copy link', ar: 'انسخ الرابط' })}
        </button>
      </div>
      <p className={styles['visuallyHidden']} aria-live="polite">
        {copied ? say({ en: 'Link copied', ar: 'تم نسخ الرابط' }) : ''}
      </p>
      <div className={styles['shareRow']}>
        <a
          className={styles['primary']}
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noreferrer"
        >
          {say({ en: 'Share on WhatsApp', ar: 'شارك على واتساب' })}
        </a>
        {canShare && (
          <button
            type="button"
            className={styles['secondary']}
            onClick={() =>
              void navigator
                .share({
                  title: { en: 'Our wedding invitation', ar: 'دعوة زفافنا' }[language],
                  text: message,
                  url,
                })
                .catch(() => undefined)
            }
          >
            {say({ en: 'More ways to share', ar: 'طرق أخرى للمشاركة' })}
          </button>
        )}
        <a className={styles['secondary']} href={url} target="_blank" rel="noreferrer">
          {say({ en: 'Open invitation', ar: 'افتح الدعوة' })}
        </a>
      </div>
      <a className={styles['guestsLink']} href={inviteHref} data-lead="">
        <span className={styles['guestsLinkText']}>
          <strong>{say({ en: 'Invite a guest by name', ar: 'ادعُ ضيفًا باسمه' })}</strong>
          <span>
            {say({
              en: 'A signed invitation and a photo with your guest’s name, ready to send',
              ar: 'دعوة بتوقيعكما وصورة باسم ضيفكما، جاهزتان للإرسال',
            })}
          </span>
        </span>
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="m9 6 6 6-6 6" />
        </svg>
      </a>
      {guestsHref && (
        <a className={styles['guestsLink']} href={guestsHref}>
          <span className={styles['guestsLinkText']}>
            <strong>{say({ en: 'Your guest list', ar: 'قائمة ضيوفك' })}</strong>
            <span>
              {say({
                en: 'See who is coming as replies arrive',
                ar: 'تعرّف على من سيحضر فور وصول ردود الضيوف',
              })}
            </span>
          </span>
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="m9 6 6 6-6 6" />
          </svg>
        </a>
      )}
      <button type="button" className={styles['textButton']} onClick={onKeepEditing}>
        {say({ en: 'Keep editing', ar: 'متابعة التعديل' })}
      </button>
    </section>
  );
}
