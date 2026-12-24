import { forwardRef } from 'react';
import { Image, View } from 'react-native';
import { Text } from '../theme/Text.tsx';
import { LinearGradient } from 'expo-linear-gradient';
import { CARD_SIZES, CARD_TEMPLATES, fitFontSize, limitCardTranslation } from '@shared/share.ts';
import type { CardContent, CardFormat, CardTemplateId } from '@shared/share.ts';
import { SERIF } from '../theme/ThemeContext.tsx';

/** The card is laid out at 1/3 of the export size and captured at 1080 px wide. */
export const CARD_LOGICAL_WIDTH = 360;
const K = CARD_LOGICAL_WIDTH / CARD_SIZES.portrait.width;

export function cardLogicalHeight(format: CardFormat): number {
  return Math.round(CARD_SIZES[format].height * K);
}

interface Props {
  content: CardContent;
  templateId: CardTemplateId;
  format: CardFormat;
}

export const ShareCard = forwardRef<View, Props>(function ShareCard({ content, templateId, format }, ref) {
  const template = CARD_TEMPLATES[templateId];
  const portrait = format === 'portrait';
  const W = CARD_LOGICAL_WIDTH;
  const H = cardLogicalHeight(format);

  // Same proportions as the web canvas renderer, scaled to logical units.
  const margin = (portrait ? 64 : 48) * K;
  const pad = (portrait ? 56 : 44) * K;
  const gap = (portrait ? 36 : 22) * K;
  const headerH = (portrait ? 120 : 84) * K;
  const footerH = (portrait ? 130 : 96) * K;
  const innerW = W - margin * 2 - pad * 2;
  const innerH = H - margin * 2 - pad * 2;
  const bodyH = innerH - headerH - footerH - gap * 2;
  const slokH = bodyH * (portrait ? 0.4 : 0.42);
  const labelH = (portrait ? 78 : 58) * K;
  const transH = bodyH - slokH - gap;
  const hasTranslation = Boolean(content.translation.trim());

  const slokSize = fitFontSize({ text: content.slok, boxWidth: innerW, boxHeight: slokH, maxSize: (portrait ? 62 : 46) * K, minSize: 26 * K, lineHeight: 1.6 });
  const translation = limitCardTranslation(content.translation, format);
  const transSize = fitFontSize({ text: translation, boxWidth: innerW, boxHeight: transH - labelH, maxSize: (portrait ? 40 : 30) * K, minSize: 20 * K, lineHeight: 1.55 });

  const latinFont = template.serif ? SERIF : undefined;
  const divider = <View style={{ alignSelf: 'center', width: '50%', height: 1, backgroundColor: template.border, opacity: 0.5 }} />;

  const body = (
    <View
      style={{
        position: 'absolute',
        left: margin,
        top: margin,
        width: W - margin * 2,
        height: H - margin * 2,
        borderRadius: 36 * K,
        borderWidth: 6 * K,
        borderColor: template.border,
        backgroundColor: template.panel,
        padding: pad,
      }}
    >
      <View style={{ height: headerH, alignItems: 'center', justifyContent: 'center' }}>
        <Image source={require('../../assets/logo-small.png')} style={{ width: (portrait ? 72 : 54) * K, height: (portrait ? 72 : 54) * K, borderRadius: (portrait ? 18 : 14) * K, marginBottom: 6 * K }} />
        <Text style={{ color: template.accent, fontSize: (portrait ? 34 : 28) * K, fontWeight: '600', fontFamily: latinFont }}>{content.reference.toUpperCase()}</Text>
      </View>
      {divider}
      <View style={{ height: slokH + gap, paddingVertical: gap / 2, justifyContent: 'center' }}>
        <Text style={{ color: template.slokColor, fontSize: slokSize, lineHeight: slokSize * 1.6, fontWeight: '600', textAlign: 'center' }}>{content.slok}</Text>
      </View>
      {divider}
      <View style={{ height: transH + gap, paddingTop: gap / 2 }}>
        {hasTranslation ? (
          <>
            <View style={{ height: transH - labelH, justifyContent: 'center' }}>
              <Text style={{ color: template.textColor, fontSize: transSize, lineHeight: transSize * 1.55, textAlign: 'center' }}>
                {translation}
              </Text>
            </View>
            <View style={{ height: labelH, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: template.mutedColor, fontSize: (portrait ? 26 : 21) * K, fontWeight: '500', textAlign: 'center' }}>{content.translationLabel}</Text>
              {content.note ? <Text style={{ color: template.mutedColor, fontSize: (portrait ? 26 : 21) * K, fontWeight: '500', textAlign: 'center' }}>{content.note}</Text> : null}
            </View>
          </>
        ) : null}
      </View>
      {divider}
      <View style={{ height: footerH, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: template.accent, fontSize: (portrait ? 40 : 32) * K, fontWeight: '700', fontFamily: latinFont }}>{content.brand}</Text>
        <Text style={{ color: template.mutedColor, fontSize: (portrait ? 24 : 20) * K, fontWeight: '500' }}>Bhagavad Gita · Read, reflect, share</Text>
      </View>
    </View>
  );

  // collapsable={false} keeps the view in the native hierarchy so it can be captured.
  return (
    <View ref={ref} collapsable={false} style={{ width: W, height: H, backgroundColor: template.background, overflow: 'hidden' }}>
      {template.backgroundEnd ? (
        <LinearGradient colors={[template.background, template.backgroundEnd]} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }} />
      ) : null}
      {body}
    </View>
  );
});
