import type { ThemeName, ThemePreference } from './types.ts';

/**
 * Semantic colour tokens. Both apps map these to native styles / CSS variables.
 * The values come from the "Gita Saarthi UI System" Stitch design (deep-green Material-style palette).
 */
export interface ThemeColors {
  /** Page background. */
  bg: string;
  /** Card surface. */
  surface: string;
  /** Recessed fills: segmented-control tracks, tiles, summary panels. */
  surfaceAlt: string;
  /** Raised fills: progress tracks, dividers. */
  surfaceHigh: string;
  /** Fill of the selected segment inside a segmented control. */
  segActive: string;
  text: string;
  textSecondary: string;
  /** Hairline borders. */
  border: string;
  /** Stronger outline for form controls. */
  outline: string;
  /** Primary colour for text/icons on bg and surface (meets 4.5:1 contrast). */
  accent: string;
  /** Soft primary tint for hover/pressed states and icon wells. */
  accentSoft: string;
  /** Text colour that sits on a solid `accent` background. */
  onAccent: string;
  /** Gold for the play and Listen buttons, and the text colour that sits on it. */
  gold: string;
  onGold: string;
  danger: string;
  success: string;
  highlight: string;
  overlay: string;
  /** Hero card (teal in every theme) and its deeper gradient end / inner panels. */
  hero: string;
  heroDeep: string;
  heroPanel: string;
  /** Headline and body text that sits on the hero card. */
  onHero: string;
  onHeroBody: string;
  /** Gold used for small text and icons on the hero card, and the light gold pill fill. */
  goldText: string;
  goldPill: string;
  /** Dark player dock / mini player and the text on it. */
  ink: string;
  onInk: string;
  /** Progress rings and "continue" accents. */
  progress: string;
  /** Text on the streak pill (sits on accentSoft). */
  streak: string;
}

export interface Theme {
  name: ThemeName;
  isDark: boolean;
  colors: ThemeColors;
}

/**
 * Palettes for the "Gita Saarthi" teal + gold design (dark is the default). The CSS variables in web/src/index.css
 * mirror these values; shared/__tests__/state.test.ts checks the contrast of each theme.
 */
export const THEMES: Record<ThemeName, Theme> = {
  light: {
    name: 'light',
    isDark: false,
    colors: {
      bg: '#F3F7F8',
      surface: '#FCFEFE',
      surfaceAlt: '#E5EEF1',
      surfaceHigh: '#D0E0E5',
      segActive: '#FCFEFE',
      text: '#182743',
      textSecondary: '#57666F',
      border: '#D0E0E5',
      outline: '#A3C2CB',
      accent: '#0B5C62',
      accentSoft: '#E0EEF0',
      onAccent: '#FFF5E1',
      gold: '#F2BC52',
      onGold: '#123A3E',
      danger: '#9B1C1C',
      success: '#2F6B3F',
      highlight: '#FBE3B0',
      overlay: 'rgba(24,39,67,0.5)',
      hero: '#0B5C62',
      heroDeep: '#084249',
      heroPanel: '#0B5C62',
      onHero: '#FFF5E1',
      onHeroBody: '#F3EBDD',
      goldText: '#F6CD7C',
      goldPill: '#CFE6E8',
      ink: '#182743',
      onInk: '#FFF6E6',
      progress: '#C45A12',
      streak: '#182743',
    },
  },
  dark: {
    name: 'dark',
    isDark: true,
    colors: {
      bg: '#0E2B34',
      surface: '#163944',
      surfaceAlt: '#0B242C',
      surfaceHigh: '#2E5560',
      segActive: '#163944',
      text: '#FFF1DC',
      textSecondary: '#A9BFC4',
      border: '#2E5560',
      outline: '#47737E',
      accent: '#F2BC52',
      accentSoft: '#3A3218',
      onAccent: '#163944',
      gold: '#F2BC52',
      onGold: '#123A3E',
      danger: '#FF8A80',
      success: '#6FCF8E',
      highlight: '#3A3218',
      overlay: 'rgba(2,10,14,0.7)',
      hero: '#0C4A51',
      heroDeep: '#05141A',
      heroPanel: '#0C4A51',
      onHero: '#FFF6E6',
      onHeroBody: '#F3EBDD',
      goldText: '#F2BC52',
      goldPill: '#2A5963',
      ink: '#1D4B58',
      onInk: '#FFF6E6',
      progress: '#F59A45',
      streak: '#FFF1DC',
    },
  },
  sepia: {
    name: 'sepia',
    isDark: false,
    colors: {
      bg: '#F1E6CC',
      surface: '#FAF1DC',
      surfaceAlt: '#E8DAB8',
      surfaceHigh: '#D8C79B',
      segActive: '#FAF1DC',
      text: '#23271F',
      textSecondary: '#5A5744',
      border: '#D8C79B',
      outline: '#B5A275',
      accent: '#0B5C62',
      accentSoft: '#EFD99F',
      onAccent: '#FFF5E1',
      gold: '#F2BC52',
      onGold: '#123A3E',
      danger: '#9B1C1C',
      success: '#2F6B3F',
      highlight: '#EFD99F',
      overlay: 'rgba(35,39,31,0.5)',
      hero: '#0B5C62',
      heroDeep: '#084249',
      heroPanel: '#0B5C62',
      onHero: '#FFF5E1',
      onHeroBody: '#F3EBDD',
      goldText: '#F6CD7C',
      goldPill: '#C9DDD2',
      ink: '#1F3A40',
      onInk: '#FFF6E6',
      progress: '#B8520F',
      streak: '#23271F',
    },
  },
};

export const THEME_NAMES: readonly ThemeName[] = ['light', 'dark', 'sepia'];

export function resolveThemeName(preference: ThemePreference, systemScheme: 'light' | 'dark' | null | undefined): ThemeName {
  if (preference === 'system') return systemScheme === 'dark' ? 'dark' : 'light';
  return preference;
}

export function resolveTheme(preference: ThemePreference, systemScheme: 'light' | 'dark' | null | undefined): Theme {
  return THEMES[resolveThemeName(preference, systemScheme)];
}

// ---- WCAG contrast helpers (used by tests and the share-card renderer) ----

function channel(v: number): number {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function luminance(hex: string): number {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}
