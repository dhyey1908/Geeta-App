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
