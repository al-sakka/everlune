import type { ThemeTokens } from '../schemas/theme';

/**
 * Engine base theme: the bottom layer of every merge. Complete by construction, so
 * templates only declare what makes them distinctive.
 */
export const BASE_THEME: ThemeTokens = {
  colors: {
    background: '#ffffff',
    surface: '#f7f7f5',
    text: '#1f1f1f',
    textMuted: '#5c5c5c',
    primary: '#1f1f1f',
    onPrimary: '#ffffff',
    accent: '#8a7a5c',
    border: '#d9d6cf',
  },
  typography: {
    heading: { latin: 'cormorant-garamond', arabic: 'amiri' },
    body: { latin: 'jost', arabic: 'ibm-plex-sans-arabic' },
    accent: { latin: 'cormorant-garamond', arabic: 'amiri' },
    baseSize: 17,
    scale: 1.25,
    headingWeight: 400,
  },
  shape: { radius: 4, borderWidth: 1 },
  spacing: { density: 'comfortable' },
  decoration: { ornament: 'subtle' },
  sections: {},
};
