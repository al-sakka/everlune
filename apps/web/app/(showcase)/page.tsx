import type { Viewport } from 'next';
import { LandingPage } from '@/components/landing/LandingPage';
import { contactWhatsapp } from '@/lib/env';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#ffffff',
  colorScheme: 'light',
};

export default function HomePage() {
  return (
    <>
      <style>{'html{background-color:#fff}'}</style>
      <LandingPage whatsapp={contactWhatsapp} />
    </>
  );
}
