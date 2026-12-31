import Link from 'next/link';
import { CONTACT } from '@/lib/contact';
import { Brand } from './Brand';
import { EmailLink } from './EmailLink';
import { DiscordIcon, FacebookIcon, MailIcon, PhoneIcon, PinIcon, WhatsAppIcon } from './icons';
import styles from './SiteFooter.module.css';

const COLUMNS = [
  {
    title: 'Explore',
    links: [
      ['/#templates', 'Moods'],
      ['/#how', 'How it works'],
      ['/#pricing', 'Pricing'],
    ],
  },
  {
    title: 'Your invitation',
    links: [
      ['/create', 'Create one'],
      ['/account', 'My invitations'],
    ],
  },
  {
    title: 'Legal',
    links: [
      ['/privacy', 'Privacy'],
      ['/terms', 'Terms'],
      ['/refunds', 'Refunds'],
    ],
  },
] as const;

const SOCIAL = [
  [CONTACT.whatsapp, 'WhatsApp', WhatsAppIcon],
  [CONTACT.discord, 'Discord', DiscordIcon],
  [CONTACT.facebook, 'Facebook', FacebookIcon],
] as const;

/** Who we are and how to reach us, then every page, at the foot of the homepage and policies. */
export function SiteFooter({ className }: { readonly className?: string | undefined }) {
  return (
    <footer className={className ? `${styles['footer']} ${className}` : styles['footer']}>
      <div className={styles['inner']}>
        <div className={styles['about']}>
          <Brand onNight />
          <p className={styles['tagline']}>Cinematic wedding invitations to share as one link.</p>
          <ul className={styles['contact']}>
            <li>
              <EmailLink>
                <MailIcon />
                {CONTACT.address}
              </EmailLink>
            </li>
            <li>
              <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon />
                Chat on WhatsApp
              </a>
            </li>
            <li>
              <a href={`tel:${CONTACT.phone}`}>
                <PhoneIcon />
                {CONTACT.phone}
              </a>
            </li>
            <li className={styles['place']}>
              <PinIcon />
              {CONTACT.city}
            </li>
          </ul>
        </div>
        <nav aria-label="Footer" className={styles['columns']}>
          {COLUMNS.map(({ title, links }) => (
            <div key={title}>
              <h2 className={styles['heading']}>{title}</h2>
              <ul>
                {links.map(([href, label]) => (
                  <li key={href}>
                    <Link href={href} prefetch={false}>
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className={styles['base']}>
          <p>© {new Date().getFullYear()} Everlune. All rights reserved.</p>
          <ul className={styles['icons']}>
            <li>
              <EmailLink label="Email">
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
