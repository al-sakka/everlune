import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import {
  type ClaimResult,
  claimTransferAction,
  withdrawTransferAction,
} from '@/app/(site)/checkout/actions';
import editor from '@/components/editor/Editor.module.css';
import { useLanguage, useSay } from '@/components/language/LanguageProvider';
import type { Words } from '@/lib/language';
import { money } from '@/lib/money';
import { OFFLINE } from '@/lib/offline';
import type { InstapayOffer, Price } from '@/lib/server/checkout';
import styles from './Checkout.module.css';

const PROBLEMS: Record<Exclude<ClaimResult, 'ok'>, Words> = {
  name: {
    en: 'Enter the name on the account you paid from.',
    ar: 'أدخل اسم صاحب الحساب الذي حوّلت منه المبلغ.',
  },
  busy: {
    en: 'Too many tries. Please wait a little and try again.',
    ar: 'تكررت المحاولات. انتظر قليلًا ثم حاول مجددًا.',
  },
  gone: {
    en: 'This payment is no longer open. Reload the page and try again.',
    ar: 'انتهت جلسة الدفع. حدّث الصفحة وحاول مجددًا.',
  },
};

/** How wide InstaPay's mark sits on the QR code, in its squares: well within what it can repair. */
const LOGO_SQUARES = 15;

/**
 * Paying by InstaPay: where to send the money, then "I have sent it". The owner checks the bank
 * account and approves, and this page, which keeps asking the server, opens the invitation.
 */
export function InstaPay({
  orderId,
  price,
  offer,
  email,
  chosen,
  onChecking,
}: {
  readonly orderId: string;
  readonly price: Price;
  readonly offer: InstapayOffer;
  readonly email: string;
  /** They already picked InstaPay above, so its code shows at once. Otherwise it is offered here. */
  readonly chosen: boolean;
  /** While a transfer is being checked, nothing else about the order can change. */
  readonly onChecking: (checking: boolean) => void;
}) {
  const say = useSay();
  const language = useLanguage();
  const [claim, setClaim] = useState(offer.claim);
  const [open, setOpen] = useState(chosen || offer.claim !== null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Words | null>(null);
  const [paid, setPaid] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const steps = useRef<HTMLOListElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const offerButton = useRef<HTMLButtonElement>(null);
  const id = useId();
  const total = money(price.total, price.currency, language);
  const checking = claim === 'waiting';

  useEffect(() => {
    onChecking(checking);
  }, [checking, onChecking]);

  useEffect(() => {
    if (!checking) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = async () => {
      clearTimeout(timer);
      if (!document.hidden) {
        try {
          const response = await fetch(`/api/checkout/status?order=${orderId}`, {
            cache: 'no-store',
          });
          if (stopped) return;
          if (response.status === 401) {
            window.location.assign('/sign-in?next=/checkout');
            return;
          }
          const body = (await response.json()) as {
            status?: string;
            invitationId?: string;
            transfer?: InstapayOffer['claim'];
          };
          if (body.status === 'paid' && body.invitationId) {
            setPaid(true);
            window.location.replace(`/create/${body.invitationId}`);
            return;
          }
          if (body.status === 'pending' && body.transfer && body.transfer !== 'waiting') {
            setClaim(body.transfer);
            return;
          }
        } catch {
          // Offline for a moment: keep trying.
        }
      }
      clearTimeout(timer);
      if (!stopped) timer = setTimeout(() => void ask(), 8000);
    };
    const onVisible = () => {
      if (!document.hidden) void ask();
    };
    timer = setTimeout(() => void ask(), 4000);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [checking, orderId]);

  // The button they pressed is gone: carry on from what replaced it.
  const pressed = useRef(false);
  useEffect(() => {
    if (!pressed.current) return;
    pressed.current = false;
    (checking ? status : open ? steps : offerButton).current?.focus();
  }, [open, checking]);

  const run = async (task: () => Promise<Words | null>) => {
    setBusy(true);
    setError(null);
    try {
      setError(await task());
    } catch {
      setError(OFFLINE);
    }
    setBusy(false);
  };

  if (checking) {
    return (
      <div className={styles['payCard']}>
        <p ref={status} className={styles['status']} role="status" tabIndex={-1}>
          {paid ? (
            say({
              en: 'Payment confirmed. Opening your invitation…',
              ar: 'تأكّد الدفع. نفتح دعوتك الآن…',
            })
          ) : (
            <>
              <strong>
                {say({
                  en: `We are checking your transfer of ${total}.`,
                  ar: `نراجع تحويلك بمبلغ ${total}.`,
                })}
              </strong>{' '}
              {say<ReactNode>({
                en: `Our team checks each transfer. You can close this page. We’ll email ${email} when your invitation is ready.`,
                ar: (
                  <>
                    يراجع فريقنا كل تحويل. يمكنك إغلاق الصفحة، وسنرسل رسالة إلى <bdi>{email}</bdi>{' '}
                    فور جاهزية دعوتك.
                  </>
                ),
              })}
            </>
          )}
        </p>
        {error && (
          <p className={editor['error']} role="alert">
            {say(error)}
          </p>
        )}
        <button
          type="button"
          className={`${editor['textButton']} ${styles['start']}`}
          disabled={busy || paid}
          onClick={() =>
            void run(async () => {
              await withdrawTransferAction(orderId);
              pressed.current = true;
              setClaim('withdrawn');
              return null;
            })
          }
        >
          {say({ en: 'I have not sent it yet', ar: 'لم أُجرِ التحويل بعد' })}
        </button>
      </div>
    );
  }

  if (!open) {
    return (
      <div className={styles['options']} role="group" aria-labelledby={`${id}-options`}>
        <p id={`${id}-options`} className={editor['label']}>
          {say({ en: 'How would you like to pay?', ar: 'كيف تفضّل الدفع؟' })}
        </p>
        <button
          ref={offerButton}
          type="button"
          className={`${editor['primary']} ${styles['branded']}`}
          onClick={() => {
            pressed.current = true;
            setOpen(true);
          }}
        >
          {say({ en: `Pay ${total} with`, ar: `ادفع ${total} عبر` })} <Logo />
        </button>
        <button type="button" className={styles['locked']} disabled>
          <svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16">
            <path
              d="M6 9V6.5a4 4 0 0 1 8 0V9M5 9h10v8H5z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
          <span>{say({ en: 'Card', ar: 'بطاقة' })}</span>{' '}
          <span>{say({ en: 'Not available right now', ar: 'غير متاحة حاليًا' })}</span>
        </button>
      </div>
    );
  }

  return (
    <form
      className={styles['payCard']}
      onSubmit={(event) => {
        event.preventDefault();
        void run(async () => {
          const result = await claimTransferAction(orderId, name);
          if (result === 'ok') {
            pressed.current = true;
            setClaim('waiting');
            return null;
          }
          if (result === 'name') input.current?.focus();
          return PROBLEMS[result];
        });
      }}
    >
      {!chosen && (
        <button
          type="button"
          className={`${editor['textButton']} ${styles['back']}`}
          disabled={busy}
          onClick={() => {
            pressed.current = true;
            setError(null);
            setOpen(false);
          }}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            width="14"
            height="14"
            className={styles['backIcon']}
          >
            <path
              d="M12 4.5 6.5 10l5.5 5.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          {say({ en: 'Back to payment options', ar: 'العودة إلى طرق الدفع' })}
        </button>
      )}
      {claim === 'declined' && (
        <p className={editor['error']} role="alert">
          {say({
            en: 'We could not find your transfer. Check the name and the amount in InstaPay, then tell us again. You do not need to pay twice.',
            ar: 'لم نعثر على التحويل. راجع الاسم والمبلغ في InstaPay وأرسل التفاصيل مجددًا. يرجى عدم تحويل المبلغ مرة أخرى.',
          })}
        </p>
      )}
      <ol ref={steps} className={styles['steps']} tabIndex={-1}>
        <li>
          <p className={styles['status']}>
            <span className={styles['onPhone']}>
              {say({
                en: 'Scan this code or open InstaPay',
                ar: 'امسح الرمز أو افتح InstaPay',
              })}
            </span>
            <span className={styles['onComputer']}>
              {say({ en: 'Scan this code with your phone', ar: 'امسح الرمز بكاميرا هاتفك' })}
            </span>
            {say({ en: ', then send exactly', ar: '، ثم حوّل المبلغ التالي بالضبط' })}{' '}
            <strong>{total}</strong>.
          </p>
          <svg
            className={styles['qr']}
            role="img"
            aria-label={say({ en: 'InstaPay QR code', ar: 'رمز QR الخاص بـ InstaPay' })}
            viewBox={`0 0 ${String(offer.qr.size)} ${String(offer.qr.size)}`}
            shapeRendering="crispEdges"
          >
            <path d={offer.qr.path} />
            <image
              href="/pay/ipn.svg"
              x={(offer.qr.size - LOGO_SQUARES) / 2}
              y={(offer.qr.size - LOGO_SQUARES) / 2}
              width={LOGO_SQUARES}
              height={LOGO_SQUARES}
            />
          </svg>
          {/* InstaPay claims these links on phones, so the app opens as if the code was scanned. */}
          <a
            className={`${editor['primary']} ${styles['branded']} ${styles['openApp']} ${styles['onPhone']}`}
            href={offer.link}
            rel="noreferrer"
          >
            {say({ en: 'Open', ar: 'افتح' })} <Logo />
          </a>
        </li>
        <li>
          <label className={editor['label']} htmlFor={`${id}-name`}>
            {say({
              en: 'Then tell us the name on the account you paid from',
              ar: 'بعد التحويل، أدخل اسم صاحب الحساب الذي حوّلت منه',
            })}
          </label>
          <input
            ref={input}
            id={`${id}-name`}
            className={editor['input']}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError(null);
            }}
            autoComplete="name"
            maxLength={80}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
          />
          {error && (
            <p id={`${id}-error`} className={editor['error']} role="alert">
              {say(error)}
            </p>
          )}
          <button
            type="submit"
            className={`${editor['primary']} ${styles['sent']}`}
            disabled={busy}
          >
            {busy
              ? say({ en: 'Submitting…', ar: 'نرسل التفاصيل…' })
              : say({ en: `I have sent ${total}`, ar: `حوّلت ${total}` })}
          </button>
        </li>
      </ol>
    </form>
  );
}

/** InstaPay's own wordmark, in white for our dark buttons. */
function Logo() {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a 9 KB file, already the right size
    <img
      className={styles['logo']}
      src="/pay/instapay.webp"
      alt="InstaPay"
      width={480}
      height={59}
    />
  );
}
