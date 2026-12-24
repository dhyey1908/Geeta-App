import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text } from '../theme/Text.tsx';
import { ChevronDown, Play, RefreshCw, Sparkles, Square, Volume2 } from 'lucide-react-native';
import type { AuthorKey, TranslationLanguage, Verse } from '@shared/types.ts';
import { RECITATION_FAILED_MESSAGE, RECITATION_FALLBACK_NOTE, RECITATION_NOT_SAVED_NOTE, SPEECH_FALLBACK_NOTE, SPEECH_SOURCE_LABEL, SPEECH_SPEED_LABEL, availableSpeechSources, speechText } from '@shared/audio.ts';
import type { RecitationFallback, SpeechSource, SpeechSpeed } from '@shared/audio.ts';
import { LANG_LABEL, LANG_NATIVE_LABEL } from '@shared/authors.ts';
import { verseRefLabel } from '@shared/sanskrit.ts';
import { bindClosing, shlokaLines } from '@shared/text.ts';
import type { ContentEntry } from '@shared/verseContent.ts';
import { getCommentaryGroups, primaryTranslation } from '@shared/verseContent.ts';
import { MACHINE_TRANSLATION_LABEL } from '@shared/gujarati.ts';
import type { GujaratiState } from '../hooks/useContent.ts';
import { useAudioPlayer } from '../hooks/useAudioPlayer.ts';
import { HeroTone } from '../theme/ThemeContext.tsx';
import { AUDIO_SOURCE } from '../lib/audioLibrary.ts';
import { AudioControls } from './AudioPlayer.tsx';
import { useSpeech } from '../hooks/useSpeech.ts';
import { audioUrlFor, consumeAutoplay, neighbourVerse, requestAutoplay } from '@shared/player.ts';
import type { VerseRef } from '@shared/player.ts';
import { useOnline } from '../hooks/useStore.ts';
import { useTheme } from '../theme/ThemeContext.tsx';
import { FONT } from '../theme/fonts.ts';
import { Button, Card, Segmented, Skeleton, Txt } from './ui.tsx';

/** Sanskrit text, scaled by the user's Sanskrit font-size setting. */
export function SanskritText({ children, color, size = 22 }: { children: string; color?: string; size?: number }) {
  const { colors, sanskritScale } = useTheme();
  const fontSize = size * sanskritScale;
  return (
    <Text style={{ color: color ?? colors.accent, fontSize, lineHeight: fontSize * 1.75, fontFamily: FONT.sanskrit, textAlign: 'center' }}>{children}</Text>
  );
}

/**
 * A shloka shown one line (pada) per row. Each line shrinks to fit the card instead of wrapping, so the
 * verse never breaks in the middle of a line.
 */
export function ShlokaLines({ lines, color, size = 22, activeLine = -1 }: { lines: readonly string[]; color?: string; size?: number; activeLine?: number }) {
  const { colors, sanskritScale } = useTheme();
  const fontSize = size * sanskritScale;
  return (
    <View style={{ alignSelf: 'stretch' }}>
      {lines.map((line, i) => (
        <Text
          key={i}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          style={{ color: i === activeLine ? colors.gold : (color ?? colors.text), fontSize, lineHeight: fontSize * 1.65, fontFamily: FONT.sanskrit, textAlign: 'center' }}
        >
          {line}
        </Text>
      ))}
    </View>
  );
}

/** Translation / commentary body text, scaled by the user's translation font-size setting. */
export function BodyText({ children, muted, size = 14, lang }: { children: string; muted?: boolean; size?: number; lang?: 'hi' | 'gu' | 'en' | 'sa' }) {
  const { colors, translationScale } = useTheme();
  const fontSize = size * translationScale;
  // Hindi and Gujarati use their dedicated Noto faces; other text uses Commissioner via the Text wrapper.
  const fontFamily = lang === 'hi' || lang === 'sa' ? FONT.hindi : lang === 'gu' ? FONT.gujarati : undefined;
  return <Text style={{ color: muted ? colors.textSecondary : colors.text, fontSize, lineHeight: fontSize * 1.7, fontFamily }}>{children}</Text>;
}

export function Pill({ children }: { children: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: '500' }}>{children}</Text>
    </View>
  );
}

function SlokaCardBody({ verse, showTransliteration }: { verse: Verse; showTransliteration: boolean }) {
  const { colors } = useTheme();
  return (
    <Card style={{ borderColor: 'transparent', borderRadius: 24, padding: 20, gap: 14 }}>
      <Txt variant="accent" style={{ fontFamily: FONT.sanskrit, lineHeight: 20, textAlign: 'center' }}>
        {verseRefLabel(verse.chapter, verse.verse)}
      </Txt>
      <ShlokaLines lines={shlokaLines(verse.slok)} size={24} />
      {showTransliteration && verse.transliteration ? (
        <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 14 }}>
          <Text style={{ color: colors.textSecondary, fontStyle: 'italic', fontSize: 13, lineHeight: 20, textAlign: 'center' }}>{bindClosing(verse.transliteration)}</Text>
        </View>
      ) : null}
    </Card>
  );
}

/** The verse on the teal hero card: one line per row, cream text, transliteration underneath. */
export function SlokaCard({ verse, showTransliteration }: { verse: Verse; showTransliteration: boolean }) {
  return (
    <HeroTone>
      <SlokaCardBody verse={verse} showTransliteration={showTransliteration} />
    </HeroTone>
  );
}

export function TranslationCard({ label, sublabel, text, lang }: { label: string; sublabel?: string; text: string; lang?: 'hi' | 'gu' | 'en' }) {
  return (
    <Card style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Txt variant="accent">{label}</Txt>
        {sublabel ? (
          <Txt variant="tiny" style={{ flexShrink: 1, textAlign: 'right' }}>
            {sublabel}
          </Txt>
        ) : null}
      </View>
      <BodyText lang={lang}>{text}</BodyText>
    </Card>
  );
}

export function GujaratiCard({ state, onRetry }: { state: GujaratiState; onRetry: () => void }) {
  return (
    <Card style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Txt variant="accent">Gujarati</Txt>
          <Pill>Machine translated</Pill>
        </View>
      </View>
      {state.status === 'loading' && (
        <View style={{ gap: 8 }} accessibilityLabel="Translating to Gujarati">
          <Skeleton width="92%" />
          <Skeleton width="66%" />
        </View>
      )}
      {state.status === 'ready' && (
        <>
          <BodyText lang="gu">{state.text}</BodyText>
          <Txt variant="tiny">{MACHINE_TRANSLATION_LABEL}</Txt>
        </>
      )}
      {state.status === 'error' && (
        <View style={{ gap: 8 }} accessibilityRole="alert">
          <Txt variant="muted">{state.message}</Txt>
          <Button variant="secondary" icon={RefreshCw} onPress={onRetry} style={{ alignSelf: 'flex-start' }}>
            Retry
          </Button>
        </View>
      )}
      {state.status === 'idle' && <Txt variant="muted">Gujarati translation is turned off in Settings.</Txt>}
    </Card>
  );
}

/**
 * Listen to the verse. Sanskrit streams a recorded chanting; if that is offline or fails, and for
 * Hindi and Gujarati, the device's text-to-speech reads the text. Only one of them plays at a time.
 */
export function ListenCard({ verse, gujarati, onNavigate }: { verse: Verse; gujarati: GujaratiState; onNavigate?: (ref: VerseRef) => void }) {
  const { colors } = useTheme();
  const { state, play, stop } = useSpeech();
  const online = useOnline();
  const player = useAudioPlayer(verse.chapter, verse.verse, onNavigate);
  const [source, setSource] = useState<SpeechSource>('sa');
  const [speed, setSpeed] = useState<SpeechSpeed>('normal');
  const [fallback, setFallback] = useState<RecitationFallback | null>(null);

  const guText = gujarati.status === 'ready' ? gujarati.text : null;
  // Only the Sanskrit chanting is offered; reading the Hindi or English meaning aloud is not (for now).
  const sources: SpeechSource[] = availableSpeechSources(verse, guText !== null).filter((s) => s === 'sa');
  const active: SpeechSource = sources.includes(source) ? source : 'sa';
  const text = speechText(verse, active, guText);
  const recording = active === 'sa' && audioUrlFor(verse.chapter, verse.verse, AUDIO_SOURCE) !== null;
  const speaking = state.status === 'speaking';

  const prev = neighbourVerse(verse.chapter, verse.verse, -1);
  const next = neighbourVerse(verse.chapter, verse.verse, 1);
  // Stepping to another shloka while listening keeps listening on the new one.
  const step = (ref: VerseRef | null) => {
    if (!ref || !onNavigate) return;
    if (player.status === 'playing' || player.status === 'loading') requestAutoplay(ref.chapter, ref.verse);
    onNavigate(ref);
  };

  const startRecording = async () => {
    stop();
    setFallback(null);
    const result = await player.play();
    if (result !== 'failed') return;
    setFallback(online ? 'unavailable' : 'offline');
    if (text) void play(text, active, speed);
  };
  const startRecordingRef = useRef(startRecording);
  startRecordingRef.current = startRecording;

  // Automatic chapter playback arrives here from the previous shloka and starts at once.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (consumeAutoplay(verse.chapter, verse.verse)) void startRecordingRef.current();
    }, 0);
    return () => clearTimeout(timer);
  }, [verse.chapter, verse.verse]);

  const changeSource = (s: SpeechSource) => {
    stop();
    player.stop();
    setFallback(null);
    setSource(s);
  };
  const changeSpeed = (s: SpeechSpeed) => {
    stop();
    setSpeed(s);
  };

  const note = [speaking && fallback ? RECITATION_FALLBACK_NOTE[fallback] : '', speaking ? state.note : ''].filter(Boolean).join(' ');
  const speechError = state.status === 'error' ? state.message : null;
  const error = recording ? null : speechError;
  // The recording failed and nothing else is reading the verse: say so, and let the user try again.
  const recordingFailed = recording && fallback !== null && !speaking && player.status !== 'playing' && player.status !== 'loading';
  const notSaved = recording && !online && !player.offlineCopy && !recordingFailed;

  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Volume2 size={20} strokeWidth={1.75} color={colors.accent} />
          <Txt variant="body" style={{ fontSize: 16, fontWeight: '600' }} accessibilityRole="header">
            Listen
          </Txt>
        </View>
        {!recording ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={speaking ? 'Stop playing' : `Read the ${SPEECH_SOURCE_LABEL[active]} text aloud`}
            accessibilityState={{ disabled: !text }}
            disabled={!text}
            onPress={() => (speaking ? stop() : void play(text, active, speed))}
            style={({ pressed }) => ({
              minHeight: 44,
              borderRadius: 18,
              paddingHorizontal: 16,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              backgroundColor: colors.accent,
              opacity: !text ? 0.5 : pressed ? 0.85 : 1,
            })}
          >
            {speaking ? <Square size={16} color={colors.onAccent} fill={colors.onAccent} /> : <Play size={16} color={colors.onAccent} fill={colors.onAccent} />}
            <Text style={{ color: colors.onAccent, fontSize: 12, fontWeight: '500' }}>{speaking ? 'Stop' : 'Play'}</Text>
          </Pressable>
        ) : null}
      </View>
      {sources.length > 1 ? (
        <Segmented<SpeechSource>
          label="Listen in"
          value={active}
          onChange={changeSource}
          options={sources.map((s) => ({ value: s, label: SPEECH_SOURCE_LABEL[s] }))}
        />
      ) : null}
      {recording ? (
        <>
          <AudioControls
            player={player}
            chapter={verse.chapter}
            onPlay={() => void startRecording()}
            onPrev={onNavigate && prev ? () => step(prev) : undefined}
            onNext={onNavigate && next ? () => step(next) : undefined}
          />
          {notSaved ? <Txt variant="tiny">{RECITATION_NOT_SAVED_NOTE}</Txt> : null}
          {recordingFailed && fallback ? (
            <View accessibilityRole="alert" style={{ gap: 8, borderRadius: 10, backgroundColor: colors.surfaceAlt, padding: 12 }}>
              <Txt variant="small" style={{ color: colors.danger }}>
                {RECITATION_FAILED_MESSAGE[fallback]}
              </Txt>
              {speechError ? <Txt variant="tiny">{speechError}</Txt> : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Try playing the recording again"
                onPress={() => void startRecording()}
                style={{ minHeight: 44, alignSelf: 'flex-start', borderRadius: 22, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.accent }}
              >
                <RefreshCw size={16} color={colors.onAccent} />
                <Text style={{ color: colors.onAccent, fontSize: 14, fontWeight: '500' }}>Try again</Text>
              </Pressable>
            </View>
          ) : null}
          {speaking ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderRadius: 10, backgroundColor: colors.surfaceAlt, padding: 10 }}>
              <Txt variant="tiny" style={{ flex: 1 }}>
                {note || 'Reading aloud with your device’s voice.'}
              </Txt>
              <Pressable accessibilityRole="button" accessibilityLabel="Stop reading aloud" onPress={stop} style={{ minHeight: 44, borderRadius: 18, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.accent }}>
                <Square size={14} color={colors.onAccent} fill={colors.onAccent} />
                <Text style={{ color: colors.onAccent, fontSize: 12, fontWeight: '500' }}>Stop</Text>
              </Pressable>
            </View>
          ) : null}
        </>
      ) : (
        <Segmented<SpeechSpeed>
          label="Playback speed"
          value={speed}
          onChange={changeSpeed}
          options={(['slow', 'normal'] as const).map((s) => ({ value: s, label: SPEECH_SPEED_LABEL[s] }))}
        />
      )}
      {error ? (
        <Txt variant="small" style={{ color: colors.danger }} accessibilityRole="alert">
          {error}
        </Txt>
      ) : !recording && note ? (
        <Txt variant="tiny">{note}</Txt>
      ) : !recording && active === 'gu' ? (
        <Txt variant="tiny">{SPEECH_FALLBACK_NOTE.gu}</Txt>
      ) : null}
    </Card>
  );
}

/** Translations for the verse in the user's preferred order (never includes commentary). */
export function TranslationsSection({
  verse,
  order,
  gujarati,
  onRetryGujarati,
}: {
  verse: Verse;
  order: TranslationLanguage[];
  gujarati: GujaratiState;
  onRetryGujarati: () => void;
}) {
  return (
    <View style={{ gap: 8 }}>
      <Txt variant="heading" accessibilityRole="header">
        Translations
      </Txt>
      {order.map((lang) => {
        if (lang === 'gu') return <GujaratiCard key="gu" state={gujarati} onRetry={onRetryGujarati} />;
        const entry = primaryTranslation(verse, lang);
        return (
          <TranslationCard
            key={lang}
            label={lang === 'hi' ? 'Hindi' : 'English'}
            lang={lang}
            sublabel={entry?.range ? `Verses ${entry.range}` : undefined}
            text={entry?.text ?? (lang === 'hi' ? 'अनुवाद उपलब्ध नहीं है।' : 'Translation not available.')}
          />
        );
      })}
    </View>
  );
}

function ExpandableText({ text, lang, limit = 700 }: { text: string; lang?: 'hi' | 'gu' | 'en' | 'sa'; limit?: number }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const long = text.length > limit;
  const shown = open || !long ? text : `${text.slice(0, limit).trimEnd()}…`;
  return (
    <View>
      <BodyText muted lang={lang}>{shown}</BodyText>
      {long && (
        <Pressable accessibilityRole="button" onPress={() => setOpen((o) => !o)} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ color: colors.accent, fontWeight: '500', fontSize: 12 }}>{open ? 'Show less' : 'Read more'}</Text>
        </Pressable>
      )}
    </View>
  );
}

export function entryLabel(entry: ContentEntry): string {
  const lang = LANG_NATIVE_LABEL[entry.lang];
  if (entry.isRenderingOfCommentary) return `${lang} rendering of the commentary`;
  return `${lang} commentary`;
}

export function CommentarySection({ verse, defaultAuthor }: { verse: Verse; defaultAuthor: AuthorKey }) {
  const { colors } = useTheme();
  const groups = getCommentaryGroups(verse);
  const [openKeys, setOpenKeys] = useState<Set<AuthorKey>>(() => {
    const preferred = groups.find((g) => g.authorKey === defaultAuthor) ?? groups[0];
    return new Set(preferred ? [preferred.authorKey] : []);
  });

  if (groups.length === 0) {
    return (
      <View style={{ gap: 8 }}>
        <Txt variant="heading" accessibilityRole="header">
          Commentary
        </Txt>
        <Card>
          <Txt variant="muted">No commentary is available for this verse.</Txt>
        </Card>
      </View>
    );
  }

  const toggle = (key: AuthorKey) =>
    setOpenKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <View style={{ gap: 8 }}>
      <View style={{ gap: 4 }}>
        <Txt variant="heading" accessibilityRole="header">
          Commentary
        </Txt>
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-start' }}>
          <Sparkles size={14} color={colors.textSecondary} style={{ marginTop: 3 }} />
          <Txt variant="tiny" style={{ flex: 1 }}>
            Explains the verse in more depth, separate from the translation above.
          </Txt>
        </View>
      </View>
      {groups.map((group) => {
        const open = openKeys.has(group.authorKey);
        return (
          <Card key={group.authorKey} style={{ padding: 0, overflow: 'hidden' }}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              accessibilityLabel={`${group.languages.map((l) => LANG_LABEL[l]).join(' · ')} commentary`}
              onPress={() => toggle(group.authorKey)}
              style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, paddingVertical: 8 }}
            >
              <View style={{ flex: 1, gap: 4 }}>
                <Txt variant="body" style={{ fontSize: 16, fontWeight: '600' }}>
                  {group.languages.map((l) => LANG_LABEL[l]).join(' · ')} commentary
                </Txt>
                {group.languages.length === 1 && group.languages[0] !== 'en' ? <Txt variant="tiny">{`Available in ${LANG_LABEL[group.languages[0]]} only`}</Txt> : null}
              </View>
              <ChevronDown size={20} strokeWidth={1.75} color={colors.textSecondary} style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }} />
            </Pressable>
            {open && (
              <View style={{ borderTopWidth: 1, borderTopColor: colors.border, padding: 16, gap: 16 }}>
                {group.entries.map((entry) => (
                  <View key={entry.id} style={{ gap: 4 }}>
                    <Txt variant="tiny" style={{ textTransform: 'uppercase', letterSpacing: 0.8 }}>{entryLabel(entry)}</Txt>
                    <ExpandableText text={entry.text} lang={entry.lang as 'hi' | 'gu' | 'en' | 'sa'} />
                  </View>
                ))}
              </View>
            )}
          </Card>
        );
      })}
    </View>
  );
}
