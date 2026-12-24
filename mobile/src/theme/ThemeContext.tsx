import { createContext, useContext, useMemo } from 'react';
import type { ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { FONT } from './fonts.ts';
import { FONT_SCALE } from '@shared/settings.ts';
import { THEMES, resolveTheme } from '@shared/theme.ts';
import type { Theme } from '@shared/theme.ts';
import { useSettings } from '../hooks/useStore.ts';

export const SERIF = FONT.headline;

interface ThemeValue {
  theme: Theme;
  colors: Theme['colors'];
  isDark: boolean;
  /** Font size multipliers from Settings. */
  sanskritScale: number;
  translationScale: number;
}

const ThemeContext = createContext<ThemeValue>({
  theme: THEMES.light,
  colors: THEMES.light.colors,
  isDark: false,
  sanskritScale: 1,
  translationScale: 1,
});

export function useTheme(): ThemeValue {
  return useContext(ThemeContext);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { settings } = useSettings();
  const system = useColorScheme();
  const theme = resolveTheme(settings.theme, system === 'dark' ? 'dark' : 'light');
  const sanskritScale = FONT_SCALE[settings.sanskritFontSize];
  const translationScale = FONT_SCALE[settings.translationFontSize];

  const value = useMemo<ThemeValue>(
    () => ({ theme, colors: theme.colors, isDark: theme.isDark, sanskritScale, translationScale }),
    [theme, sanskritScale, translationScale],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/**
 * Re-colours everything inside it for the teal "hero" card (cream text, gold buttons), so the same
 * Card, Txt and Button components look right on the Home hero without special cases.
 */
export function HeroTone({ children }: { children: ReactNode }) {
  const parent = useTheme();
  const value = useMemo<ThemeValue>(() => {
    const c = parent.colors;
    const colors = {
      ...c,
      bg: c.hero,
      surface: c.hero,
      surfaceAlt: c.heroDeep,
      surfaceHigh: 'rgba(255,245,225,0.22)',
      border: 'rgba(255,245,225,0.25)',
      outline: c.gold,
      text: c.onHero,
      textSecondary: c.onHeroBody,
      accent: c.gold,
      accentSoft: c.heroDeep,
      onAccent: c.onGold,
    };
    return { ...parent, colors };
  }, [parent]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
