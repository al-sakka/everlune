import type { Viewport } from 'next';
import { LandingPage } from '@/components/landing/LandingPage';
import { contactWhatsapp } from '@/lib/env';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0f0d0b',
  colorScheme: 'dark',
};

export default function HomePage() {
  return (
    <>
      <style>{'html{background-color:#0f0d0b}'}</style>
      <LandingPage whatsapp={contactWhatsapp} />
    </>
  );
}
