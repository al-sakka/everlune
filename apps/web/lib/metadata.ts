import { relativeLuminance, type RenderContext } from '@everlune/invitation-core';
import type { Metadata, Viewport } from 'next';
import { siteUrl } from './env';

/** Invitation metadata: localised title/description and a share image. Never indexed. */
export const invitationMetadata = (context: RenderContext): Metadata => {
  const hero = context.sections.find((section) => section.type === 'hero');
  const image = hero?.type === 'hero' ? hero.image : undefined;
  return {
    metadataBase: new URL(siteUrl),
    title: context.document.title,
    description: context.document.description,
    // Wedding invitations are personal: keep them out of search engines.
    robots: { index: false, follow: false },
    openGraph: {
      type: 'website',
      title: context.document.title,
      description: context.document.description,
      locale: context.document.lang === 'ar' ? 'ar_AR' : 'en_US',
      ...(image
        ? { images: [{ url: image.src, width: image.width, height: image.height, alt: image.alt }] }
        : {}),
    },
  };
};

export const unavailableMetadata: Metadata = {
  title: 'Everlune',
  robots: { index: false, follow: false },
};

/** Browser chrome (theme-color) and native UI (color-scheme) follow the invitation's palette. */
export const invitationViewport = (context: RenderContext | undefined): Viewport => {
  if (!context) return { width: 'device-width', initialScale: 1 };
  const background = context.theme.tokens.colors.background;
  return {
    width: 'device-width',
    initialScale: 1,
    themeColor: background,
    colorScheme: relativeLuminance(background) < 0.2 ? 'dark' : 'light',
  };
};
