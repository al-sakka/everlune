import { SHOWCASE_IMAGES } from '@everlune/fixtures';
import type { Viewport } from 'next';
import { LandingPage } from '@/components/landing/LandingPage';
import { siteUrl } from '@/lib/env';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#fbf8fa',
  colorScheme: 'light',
};

/** The real site, or the brand name in development. */
const HOST = siteUrl.includes('localhost') ? 'everlune.app' : new URL(siteUrl).host;

const CHILDHOOD = {
  her: SHOWCASE_IMAGES['childhood-her'],
  him: SHOWCASE_IMAGES['childhood-him'],
  together: SHOWCASE_IMAGES['childhood-together'],
};

export default function HomePage() {
  return (
    <>
      <style>{'html{background-color:#fbf8fa}'}</style>
      <LandingPage host={HOST} childhood={CHILDHOOD} />
    </>
  );
}
