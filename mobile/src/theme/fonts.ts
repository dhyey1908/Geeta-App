import { CrimsonPro_400Regular, CrimsonPro_400Regular_Italic, CrimsonPro_600SemiBold } from '@expo-google-fonts/crimson-pro';
import { Commissioner_400Regular, Commissioner_500Medium, Commissioner_600SemiBold } from '@expo-google-fonts/commissioner';
import { NotoSerifDevanagari_500Medium } from '@expo-google-fonts/noto-serif-devanagari';
import { NotoSansDevanagari_400Regular, NotoSansDevanagari_500Medium } from '@expo-google-fonts/noto-sans-devanagari';
import { NotoSansGujarati_400Regular, NotoSansGujarati_500Medium } from '@expo-google-fonts/noto-sans-gujarati';
import { SplineSansMono_400Regular } from '@expo-google-fonts/spline-sans-mono';

/**
 * Font families from the "Gita Saarthi UI System" design:
 * Crimson Pro for headlines, Commissioner for UI/body text, Noto Serif Devanagari for Sanskrit,
 * Noto Sans Devanagari / Gujarati for Hindi and Gujarati translations.
 * React Native needs one registered family per weight, so these are exact family names.
 */
export const FONT = {
  headline: 'CrimsonPro_600SemiBold',
  headlineRegular: 'CrimsonPro_400Regular',
  headlineItalic: 'CrimsonPro_400Regular_Italic',
  body: 'Commissioner_400Regular',
  bodyMedium: 'Commissioner_500Medium',
  bodySemi: 'Commissioner_600SemiBold',
  sanskrit: 'NotoSerifDevanagari_500Medium',
  hindi: 'NotoSansDevanagari_400Regular',
  hindiMedium: 'NotoSansDevanagari_500Medium',
  gujarati: 'NotoSansGujarati_400Regular',
  gujaratiMedium: 'NotoSansGujarati_500Medium',
  mono: 'SplineSansMono_400Regular',
} as const;

/** Passed to expo-font's useFonts. Keys are the family names used in styles. */
export const FONT_ASSETS = {
  CrimsonPro_400Regular,
  CrimsonPro_400Regular_Italic,
  CrimsonPro_600SemiBold,
  Commissioner_400Regular,
  Commissioner_500Medium,
  Commissioner_600SemiBold,
  NotoSerifDevanagari_500Medium,
  NotoSansDevanagari_400Regular,
  NotoSansDevanagari_500Medium,
  NotoSansGujarati_400Regular,
  NotoSansGujarati_500Medium,
  SplineSansMono_400Regular,
};

/** Commissioner family for a numeric/keyword fontWeight. */
export function bodyFontForWeight(weight: unknown): string {
  const w = typeof weight === 'string' ? weight : String(weight ?? '400');
  if (w === 'bold' || w === '600' || w === '700' || w === '800' || w === '900') return FONT.bodySemi;
  if (w === '500') return FONT.bodyMedium;
  return FONT.body;
}
