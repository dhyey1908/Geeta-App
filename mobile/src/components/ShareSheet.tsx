import { useMemo, useRef, useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import type { View as RNView } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { Check, Lock, Share2, Type } from 'lucide-react-native';
import type { TranslationLanguage, VerseRef } from '@shared/types.ts';
import { CARD_SIZES, buildShareText, composeCardContent } from '@shared/share.ts';
import type { CardFormat } from '@shared/share.ts';
import { CARD_FRAMES, CARD_STYLES, isLocked } from './shareStyles.ts';
import type { CardFrameId } from './shareStyles.ts';
import { useGujarati, useVerse } from '../hooks/useContent.ts';
import { useSettings } from '../hooks/useStore.ts';
import { useTheme } from '../theme/ThemeContext.tsx';
import { Button, Chip, ErrorState, Modal, Segmented, Skeleton, Txt } from './ui.tsx';
import { CARD_LOGICAL_WIDTH, ShareCard, cardLogicalHeight } from './ShareCard.tsx';

const FORMATS: Array<{ value: CardFormat; label: string }> = [
  { value: 'portrait', label: 'Portrait' },
  { value: 'square', label: 'Square' },
];
const LANGS: Array<{ value: TranslationLanguage; label: string }> = [
  { value: 'hi', label: 'Hindi' },
  { value: 'gu', label: 'Gujarati' },
  { value: 'en', label: 'English' },
];

const PREVIEW_MAX_HEIGHT = 340;

export default function ShareSheet({ verseRef, onClose }: { verseRef: VerseRef; onClose: () => void }) {
  const { colors } = useTheme();
  const { settings } = useSettings();
  const { verse, loading, error, retry } = useVerse(verseRef.chapter, verseRef.verse);
  const [template, setTemplate] = useState<string>('teal');
  const [frame, setFrame] = useState<CardFrameId>('line');
  const [format, setFormat] = useState<CardFormat>('portrait');
  const [language, setLanguage] = useState<TranslationLanguage>(settings.preferredLanguage);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const cardRef = useRef<RNView>(null);
  const gu = useGujarati(verse, language === 'gu');

  const guText = gu.state.status === 'ready' ? gu.state.text : null;
  // The card and the text carry no "machine-translated" line, also for Gujarati.
  const content = useMemo(() => (verse ? { ...composeCardContent(verse, language, guText), note: null } : null), [verse, language, guText]);
  const waitingForGujarati = language === 'gu' && gu.state.status === 'loading';

  const logicalH = cardLogicalHeight(format);
  const scale = Math.min(1, PREVIEW_MAX_HEIGHT / logicalH);

  const shareImage = async () => {
    if (!cardRef.current) return;
    setBusy(true);
    setStatus(null);
    try {
      const size = CARD_SIZES[format];
      const uri = await captureRef(cardRef, { format: 'png', quality: 1, result: 'tmpfile', width: size.width, height: size.height });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: content?.reference });
      } else {
        setStatus('Sharing images is not available on this device. Use “Share as text” instead.');
      }
    } catch (e) {
      setStatus(e instanceof Error ? `Could not create the image: ${e.message}` : 'Could not create the image.');
    } finally {
      setBusy(false);
    }
  };

  const shareText = async () => {
    if (!content) return;
    try {
      await Share.share({ message: buildShareText(content) });
    } catch {
      setStatus('Could not share the text.');
    }
  };

  return (
    <Modal open onClose={onClose} title={`Share verse ${verseRef.chapter}.${verseRef.verse}`}>
      {loading && !verse ? (
        <Skeleton height={240} />
      ) : error || !verse || !content ? (
        <ErrorState message={error ?? 'Could not load this verse.'} onRetry={retry} />
      ) : (
        <View style={{ gap: 16 }}>
          <View style={{ alignItems: 'center', backgroundColor: colors.surfaceAlt, borderRadius: 16, padding: 12 }}>
            {waitingForGujarati ? (
              <Skeleton width={CARD_LOGICAL_WIDTH * scale} height={logicalH * scale} />
            ) : (
              <View style={{ width: CARD_LOGICAL_WIDTH * scale, height: logicalH * scale, overflow: 'hidden', borderRadius: 8 }}>
                <View style={{ width: CARD_LOGICAL_WIDTH, height: logicalH, transform: [{ scale }], transformOrigin: 'top left' }}>
                  <ShareCard ref={cardRef} content={content} templateId={template} frameId={frame} format={format} />
                </View>
              </View>
            )}
          </View>

          <View style={{ gap: 6 }}>
            <Txt variant="label">Colour</Txt>
            <View accessibilityRole="radiogroup" accessibilityLabel="Card colour" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
              {CARD_STYLES.map((s) => {
                const locked = isLocked(s);
                const on = template === s.id;
                return (
                  <Pressable
                    key={s.id}
                    accessibilityRole="radio"
                    accessibilityLabel={`${s.label}${locked ? ', paid' : ''}`}
                    accessibilityState={{ selected: on }}
                    onPress={() => (locked ? setStatus('This colour will come with the paid plan.') : (setStatus(null), setTemplate(s.id)))}
                    style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: on ? colors.accent : colors.border, backgroundColor: s.background, overflow: 'hidden' }}
                  >
                    {locked ? <Lock size={16} color={s.accent} /> : on ? <Check size={18} strokeWidth={3} color={s.accent} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
          <View style={{ gap: 6 }}>
            <Txt variant="label">Frame</Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {CARD_FRAMES.map((f) => {
                const locked = isLocked(f);
                return (
                  <Chip key={f.id} selected={frame === f.id} onPress={() => (locked ? setStatus('This frame will come with the paid plan.') : (setStatus(null), setFrame(f.id)))}>
                    {locked ? `${f.label} · Paid` : f.label}
                  </Chip>
                );
              })}
            </View>
          </View>
          <View style={{ gap: 6 }}>
            <Txt variant="label">Format</Txt>
            <Segmented label="Format" value={format} onChange={setFormat} options={FORMATS} />
          </View>
          <View style={{ gap: 6 }}>
            <Txt variant="label">Translation</Txt>
            <Segmented label="Translation language" value={language} onChange={setLanguage} options={LANGS} />
            {language === 'gu' && gu.state.status === 'error' ? (
              <View style={{ gap: 6 }}>
                <Txt variant="small" style={{ color: colors.danger }}>
                  {gu.state.message}
                </Txt>
                <Button variant="secondary" onPress={gu.retry} style={{ alignSelf: 'flex-start' }}>
                  Retry
                </Button>
              </View>
            ) : null}
          </View>

          <View style={{ gap: 8 }}>
            <Button icon={Share2} loading={busy} disabled={waitingForGujarati} onPress={() => void shareImage()}>
              Share image
            </Button>
            <Button variant="secondary" icon={Type} onPress={() => void shareText()}>
              Share as text
            </Button>
          </View>
          {status ? (
            <Txt variant="muted" accessibilityRole="alert">
              {status}
            </Txt>
          ) : null}
        </View>
      )}
    </Modal>
  );
}
