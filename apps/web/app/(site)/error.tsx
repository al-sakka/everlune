'use client';

import { StatusPage } from '@/components/StatusPage';

/** Never shows what went wrong inside. */
export default function SiteError() {
  return (
    <StatusPage
      title={{ en: 'Something went wrong', ar: 'حدث خطأ' }}
      text={{
        en: 'Your saved changes are safe. Give it a moment and try again.',
        ar: 'تعديلاتك المحفوظة آمنة. انتظر قليلًا ثم حاول مجددًا.',
      }}
    />
  );
}
