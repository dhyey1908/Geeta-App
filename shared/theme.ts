import type { ThemeName, ThemePreference } from './types.ts';

/**
 * Semantic colour tokens. Both apps map these to native styles / CSS variables.
 * The values come from the "Gita Saarthi UI System" Stitch design (deep-green Material-style palette).
 */
export interface ThemeColors {
  /** Page background (design: surface). */
  bg: string;
  /** Card surface (design: surface-container-lowest in light/sepia, surface-container in dark). */
  surface: string;
  /** Recessed fills: segmented-control tracks, tiles, summary panels (design: surface-container-low). */
  surfaceAlt: string;
  /** Raised fills: progress tracks, active segment in dark (design: surface-container-high). */
  surfaceHigh: string;
  /** Fill of the selected segment inside a segmented control. */
  segActive: string;
  text: string;
  textSecondary: string;
  /** Hairline borders (design: outline-variant). */
  border: string;
  /** Stronger outline for form controls (design: outline). */
  outline: string;
  /** Primary colour for text/icons on bg and surface (meets 4.5:1 contrast). */
  accent: string;
  /** Soft primary tint for hover/pressed states and icon wells. */
  accentSoft: string;
  /** Text colour that sits on a solid `accent` background. */
  onAccent: string;
  /** Decorative amber (not for body text). */
  gold: string;
  danger: string;
  success: string;
  highlight: string;
  overlay: string;
}

export interface Theme {
  name: ThemeName;
  isDark: boolean;
  colors: ThemeColors;
}

export const THEMES: Record<ThemeName, Theme> = {
  light: {
    name: 'light',
    isDark: false,
    colors: {
      bg: '#FFFFFF',
      surface: '#F6F8F5',
      surfaceAlt: '#ECF0ED',
      surfaceHigh: '#DFE6E1',
      segActive: '#FFFFFF',
      text: '#101412',
      textSecondary: '#38423D',
      border: '#C3CCC6',
      outline: '#5F6A64',
      accent: '#003E2E',
      accentSoft: '#DCE8E0',
      onAccent: '#FFFFFF',
      gold: '#8F6300',
      danger: '#BA1A1A',
      success: '#1E6B4B',
      highlight: '#F3E3A3',
      overlay: 'rgba(25,28,27,0.45)',
    },
  },
  dark: {
    name: 'dark',
    isDark: true,
    colors: {
      bg: '#111412',
      surface: '#1D201F',
      surfaceAlt: '#191C1B',
      surfaceHigh: '#282B29',
      segActive: '#282B29',
      text: '#E1E3E0',
      textSecondary: '#C0C9C3',
      border: '#404944',
      outline: '#8A938D',
      accent: '#9AD2BB',
      accentSoft: '#2B3A33',
      onAccent: '#003829',
      gold: '#E2B659',
      danger: '#FFB4AB',
      success: '#8FD4B0',
      highlight: '#5C4B12',
      overlay: 'rgba(0,0,0,0.6)',
    },
  },
  sepia: {
    name: 'sepia',
    isDark: false,
    colors: {
      bg: '#F2EFE4',
      surface: '#FAF8F1',
      surfaceAlt: '#E6E1D1',
      surfaceHigh: '#DAD5C2',
      segActive: '#FAF8F1',
      text: '#2B2D26',
      textSecondary: '#5A5D52',
      border: '#CFCBB9',
      outline: '#8A8C7B',
      accent: '#1B5240',
      accentSoft: '#DDE3D3',
      onAccent: '#FFFFFF',
      gold: '#8F6300',
      danger: '#A61B1B',
      success: '#1E6B4B',
      highlight: '#EBD99A',
      overlay: 'rgba(43,45,38,0.5)',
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
