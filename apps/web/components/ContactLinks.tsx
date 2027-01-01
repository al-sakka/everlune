import { CONTACT } from '@/lib/contact';
import { EmailLink } from './EmailLink';
import { T } from './language/LanguageProvider';

/** The two ways to reach us, inside a sentence. */
export function ContactLinks() {
  return (
    <>
      <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer">
        <T en="WhatsApp" ar="واتساب" />
      </a>{' '}
      <T en="or" ar="أو" />{' '}
      <EmailLink>
        <T en="email" ar="البريد الإلكتروني" />
      </EmailLink>
    </>
  );
}
