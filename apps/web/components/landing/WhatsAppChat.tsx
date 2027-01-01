'use client';

import Image from 'next/image';
import { useSay } from '@/components/language/LanguageProvider';
import styles from './Landing.module.css';
import { StatusBar } from './StatusBar';

/**
 * What a guest sees: the invitation arriving in a WhatsApp chat (dark theme), on the same
 * iPhone as the hero. The couple's message carries the link preview; the guest replies.
 * The chat chrome is decorative; the messages stay readable for screen readers.
 */
export function WhatsAppChat({ link }: { readonly link: string }) {
  const say = useSay();
  return (
    <figure
      className={styles['chat']}
      aria-label={say({
        en: 'Example of the invitation shared on WhatsApp',
        ar: 'مثال على مشاركة الدعوة على واتساب',
      })}
    >
      <div className={styles['phone']}>
        <span className={styles['phoneButtons']} aria-hidden="true" />
        <div className={styles['phoneScreen']}>
          <div className={styles['wa']}>
            <StatusBar tone="light" />

            <div className={styles['waHeader']} aria-hidden="true">
              <svg viewBox="0 0 12 20" className={styles['waBack']}>
                <path d="M10 2 2 10l8 8" />
              </svg>
              <span className={styles['waUnread']}>12</span>
              <span className={styles['waAvatar']}>
                <Image src="/showcase-photos/couple-sunset.jpg" alt="" fill sizes="40px" />
              </span>
              <span className={styles['waContact']}>
                <span className={styles['waName']}>
                  {say({ en: 'Layla & Omar', ar: 'ليلى وعمر' })}
                </span>
                <span className={styles['waStatus']}>{say({ en: 'online', ar: 'متصل الآن' })}</span>
              </span>
              <svg viewBox="0 0 24 24" className={styles['waAction']}>
                <rect x="2" y="6" width="13" height="12" rx="3" />
                <path d="m15 10.5 6-3.5v10l-6-3.5" />
              </svg>
              <svg viewBox="0 0 24 24" className={styles['waAction']}>
                <path d="M6.6 3.5 9 3l1.7 4.3-2.2 1.6a12 12 0 0 0 6.6 6.6l1.6-2.2L21 15l-.5 2.4a2.6 2.6 0 0 1-2.6 2.1A15.6 15.6 0 0 1 4.5 6.1a2.6 2.6 0 0 1 2.1-2.6Z" />
              </svg>
            </div>

            <div className={styles['waBody']}>
              <span className={styles['waDay']} aria-hidden="true">
                {say({ en: 'Today', ar: 'اليوم' })}
              </span>

              {/* The couple's message, with the link preview. */}
              <div className={styles['waIn']}>
                <span className={styles['waPreview']}>
                  <span className={styles['waPreviewImage']}>
                    <Image
                      src="/showcase-photos/hero.jpg"
                      alt=""
                      fill
                      sizes="240px"
                      className={styles['waPreviewPhoto']}
                    />
                  </span>
                  <span className={styles['waPreviewText']}>
                    <span className={styles['waPreviewTitle']}>
                      {say({ en: 'Layla & Omar · 12 June 2027', ar: 'ليلى وعمر · 12 يونيو 2027' })}
                    </span>
                    <span className={styles['waPreviewDesc']}>
                      {say({
                        en: 'Come celebrate our wedding with us. Tap to open your invitation.',
                        ar: 'يسعدنا حضوركم زفافنا. افتحوا دعوتكم من هنا.',
                      })}
                    </span>
                    <span className={styles['waPreviewSite']}>{link.split('/')[0]}</span>
                  </span>
                </span>
                <span className={styles['waText']}>
                  {say({
                    en: 'We’ve set the date! We’d love you to be there',
                    ar: 'حدّدنا يوم الزفاف! كم يسعدنا أن تشاركونا فرحتنا',
                  })}
                  <br />
                  <span className={styles['waLink']} dir="ltr">
                    {link}
                  </span>
                  <span className={styles['waMeta']} aria-hidden="true">
                    18:30
                  </span>
                </span>
                <span className={styles['waReaction']} aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3 4.5 6.6 4.5c2.1 0 3.6 1.2 4.4 2.6h2c.8-1.4 2.3-2.6 4.4-2.6 3.6 0 5.7 3.7 4.2 7.2C19.5 16.4 12 21 12 21Z" />
                  </svg>
                </span>
              </div>

              {/* The guest's reply, read (blue ticks). */}
              <div className={styles['waOut']}>
                <span className={styles['waText']}>
                  {say({
                    en: 'Wouldn’t miss it. See you on the dance floor!',
                    ar: 'ألف مبروك! سنحضر بكل سرور.',
                  })}
                  <span className={styles['waMeta']} aria-hidden="true">
                    18:32
                    <svg viewBox="0 0 18 11" className={styles['waTicks']}>
                      <path d="m1 6 3.2 3.2L11 1.5M7.6 8.6l.6.6L15 1.5" />
                    </svg>
                  </span>
                </span>
              </div>
            </div>

            <div className={styles['waInput']} aria-hidden="true">
              <svg viewBox="0 0 24 24" className={styles['waTool']}>
                <path d="M12 4v16M4 12h16" />
              </svg>
              <span className={styles['waField']}>
                <svg viewBox="0 0 24 24" className={styles['waSticker']}>
                  <path d="M4 8a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v4l-8 8H8a4 4 0 0 1-4-4Z" />
                  <path d="M20 12h-4a4 4 0 0 0-4 4v4" />
                </svg>
              </span>
              <svg viewBox="0 0 24 24" className={styles['waTool']}>
                <path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h2L9 4h6l1.5 2h2A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5Z" />
                <circle cx="12" cy="12.5" r="3.8" />
              </svg>
              <svg viewBox="0 0 24 24" className={styles['waTool']}>
                <rect x="8.5" y="2.5" width="7" height="12" rx="3.5" />
                <path d="M5 11a7 7 0 0 0 14 0M12 18v3.5" />
              </svg>
            </div>
            <span className={styles['waHome']} aria-hidden="true" />
          </div>
        </div>
      </div>
    </figure>
  );
}
