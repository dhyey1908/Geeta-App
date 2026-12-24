import { StyleSheet, Text as RNText } from 'react-native';
import type { TextProps, TextStyle } from 'react-native';
import { FONT, bodyFontForWeight } from './fonts.ts';

/**
 * Drop-in replacement for React Native's Text that applies the design's typefaces.
 * Custom fonts have one family per weight, so a plain `fontWeight` is translated to the matching
 * Commissioner face. A style that already names a `fontFamily` is respected (weight is stripped for
 * the bundled families so Android does not synthesise bold on top of a real bold face).
 */
export function Text({ style, ...rest }: TextProps) {
  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  const { fontWeight, fontFamily, ...others } = flat;
  const bundled = fontFamily && /^(CrimsonPro|Commissioner|NotoSerifDevanagari|NotoSansDevanagari|NotoSansGujarati|SplineSansMono)_/.test(fontFamily);
  if (!fontFamily) {
    const italic = others.fontStyle === 'italic';
    // Commissioner has no italic face; fall back to a synthesised oblique of the regular weight.
    return <RNText style={[others, { fontFamily: bodyFontForWeight(fontWeight) }, italic && { fontStyle: 'italic' }]} {...rest} />;
  }
  if (bundled) return <RNText style={[others, { fontFamily }]} {...rest} />;
  return <RNText style={flat} {...rest} />;
}

export { FONT };
