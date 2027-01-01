'use client';

import Link from 'next/link';
import { CONTACT } from '@/lib/contact';
import { localHref, type Words } from '@/lib/language';
import { Brand } from './Brand';
import { EmailLink } from './EmailLink';
import { useLanguage, useSay } from './language/LanguageProvider';
import { LanguageSwitch } from './language/LanguageSwitch';
import { DiscordIcon, FacebookIcon, MailIcon, PhoneIcon, PinIcon, WhatsAppIcon } from './icons';
import styles from './SiteFooter.module.css';

const COLUMNS: readonly {
  readonly title: Words;
  readonly links: readonly (readonly [string, Words])[];
}[] = [
  {
    title: { en: 'Explore', ar: 'استكشف' },
    links: [
      ['/#templates', { en: 'Designs', ar: 'التصاميم' }],
      ['/#how', { en: 'How it works', ar: 'كيف تعمل الدعوة؟' }],
      ['/#pricing', { en: 'Pricing', ar: 'السعر' }],
    ],
  },
  {
    title: { en: 'Your invitation', ar: 'دعوتك' },
    links: [
      ['/create', { en: 'Create an invitation', ar: 'أنشئ دعوة' }],
      ['/account', { en: 'My invitations', ar: 'دعواتي' }],
    ],
  },
  {
    title: { en: 'Policies', ar: 'سياسات الموقع' },
    links: [
      ['/privacy', { en: 'Privacy', ar: 'الخصوصية' }],
      ['/terms', { en: 'Terms', ar: 'الشروط' }],
      ['/refunds', { en: 'Refunds', ar: 'استرداد المبلغ' }],
    ],
  },
];

const SOCIAL = [
  [CONTACT.whatsapp, 'WhatsApp', WhatsAppIcon],
  [CONTACT.discord, 'Discord', DiscordIcon],
  [CONTACT.facebook, 'Facebook', FacebookIcon],
] as const;

/** Who we are and how to reach us, then every page, at the foot of the homepage and policies. */
export function SiteFooter({ className }: { readonly className?: string | undefined }) {
  const say = useSay();
  const language = useLanguage();
  return (
    <footer data-site className={className ? `${styles['footer']} ${className}` : styles['footer']}>
      <div className={styles['inner']}>
        <div className={styles['about']}>
          <Brand onNight />
          <p className={styles['tagline']}>
            {say({
              en: 'Your wedding story, told in pictures and shared in a single link.',
              ar: 'حكاية زفافكما بالصور، في رابط تشاركانه مع من تحبّان.',
            })}
          </p>
          <ul className={styles['contact']}>
            <li>
              <EmailLink>
                <MailIcon />
                <bdi dir="ltr">{CONTACT.address}</bdi>
              </EmailLink>
            </li>
            <li>
              <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon />
                {say({ en: 'Chat on WhatsApp', ar: 'تواصل معنا عبر واتساب' })}
              </a>
            </li>
            <li>
              <a href={`tel:${CONTACT.phone}`}>
                <PhoneIcon />
                <bdi dir="ltr">{CONTACT.phone}</bdi>
              </a>
            </li>
            <li className={styles['place']}>
              <PinIcon />
              {say(CONTACT.city)}
            </li>
          </ul>
        </div>
        <nav aria-label={say({ en: 'Footer', ar: 'روابط الموقع' })} className={styles['columns']}>
          {COLUMNS.map(({ title, links }) => (
            <div key={title.en}>
              <h2 className={styles['heading']}>{say(title)}</h2>
              <ul>
                {links.map(([href, label]) => (
                  <li key={href}>
                    <Link href={localHref(href, language)} prefetch={false}>
                      {say(label)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className={styles['base']}>
          <p>
            © {new Date().getFullYear()} Everlune.{' '}
            {say({ en: 'All rights reserved.', ar: 'جميع الحقوق محفوظة.' })}
          </p>
          <LanguageSwitch look="night" />
          <ul className={styles['icons']}>
            <li>
              <EmailLink label={say({ en: 'Email', ar: 'البريد الإلكتروني' })}>
                <MailIcon />
              </EmailLink>
            </li>
            {SOCIAL.map(([href, label, Icon]) => (
              <li key={label}>
                <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label}>
                  <Icon />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
