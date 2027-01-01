import { StatusPage } from '@/components/StatusPage';

/** An invitation, a guest list or a page that is not this account's, or not there any more. */
export default function SiteNotFound() {
  return (
    <StatusPage
      title={{ en: 'We couldn’t find this page', ar: 'لم نعثر على هذه الصفحة' }}
      text={{
        en: 'Check the link, or make sure you are signed in with the email you paid with.',
        ar: 'تحقق من الرابط، أو تأكد أنك سجّلت الدخول بالبريد الذي دفعت به.',
      }}
    />
  );
}
