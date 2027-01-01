'use client';

import { StatusPage } from '@/components/StatusPage';

/** Never shows what went wrong inside. */
export default function SiteError() {
  return (
    <StatusPage
      title={{ en: 'Something went wrong', ar: 'حدث خطأ ما' }}
      text={{
        en: 'What you saved is safe. Please try again in a moment.',
        ar: 'كل ما حفظته بأمان. حاول مرة أخرى بعد قليل.',
      }}
    />
  );
}
