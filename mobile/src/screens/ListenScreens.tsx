import { useState, useSyncExternalStore } from 'react';
import { Pressable, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Headphones, Play } from 'lucide-react-native';
import type { Chapter } from '@shared/types.ts';
import { CHAPTER_VERSE_COUNTS, TOTAL_CHAPTERS } from '@shared/constants.ts';
import { devanagariNumber } from '@shared/sanskrit.ts';
import { audioController } from '../lib/audioController.ts';
import { useChapters } from '../hooks/useContent.ts';
import { useRootNav } from '../navigation/types.ts';
import type { RootStackParamList } from '../navigation/types.ts';
import { Text } from '../theme/Text.tsx';
import { useTheme } from '../theme/ThemeContext.tsx';
import { FONT } from '../theme/fonts.ts';
import { ChapterListen } from '../components/ChapterListen.tsx';
import { ChaptersSkeleton } from '../components/HomeCards.tsx';
import { ErrorState, Screen, Txt } from '../components/ui.tsx';
import NotFound from './NotFound.tsx';

function ListenRow({ chapter }: { chapter: Chapter }) {
  const { colors } = useTheme();
  const nav = useRootNav();
  const pb = useSyncExternalStore(audioController.subscribe, audioController.getState);
  const n = chapter.chapter_number;
  const heard = pb.chapter === n && pb.chapterMode && pb.status !== 'idle';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Listen to adhyay ${n}, ${chapter.translation}, ${CHAPTER_VERSE_COUNTS[n - 1]} shlokas${heard ? ', playing now' : ''}`}
      onPress={() => nav.navigate('ListenChapter', { chapter: n })}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        minHeight: 76,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 18,
        borderWidth: heard ? 2 : 1,
        borderColor: heard ? colors.accent : colors.border,
        backgroundColor: heard ? colors.accentSoft : colors.surface,
        opacity: pressed ? 0.9 : 1,
      })}
    >
      <View style={{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: heard ? colors.gold : colors.surfaceAlt }}>
        <Text style={{ color: heard ? colors.onGold : colors.accent, fontSize: 20, fontWeight: '700', fontFamily: FONT.sanskrit }}>{devanagariNumber(n)}</Text>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ color: colors.text, fontSize: 17, lineHeight: 26, fontWeight: '600', fontFamily: FONT.sanskrit }}>
          {chapter.name}
        </Text>
        <Text numberOfLines={1} style={{ color: colors.textSecondary, fontSize: 13 }}>
          {chapter.translation} · {CHAPTER_VERSE_COUNTS[n - 1]} shlokas
        </Text>
        {heard ? <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '700', marginTop: 2 }}>Playing now</Text> : null}
      </View>
      <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent }}>
        <Play size={16} color={colors.onAccent} fill={colors.onAccent} />
      </View>
    </Pressable>
  );
}

/** The Listen tab: every adhyay as one recording, played from the first shloka to the last. */
export function ListenScreen() {
  const { chapters, loading, error, retry } = useChapters();
  return (
    <Screen style={{ gap: 10 }}>
      <Txt variant="small" style={{ paddingHorizontal: 4 }}>
        Choose an adhyay and hear it from the first shloka to the last.
      </Txt>
      <View style={{ gap: 8 }}>
        {loading ? <ChaptersSkeleton count={6} /> : error ? <ErrorState message={error} onRetry={retry} offline /> : chapters.map((c) => <ListenRow key={c.chapter_number} chapter={c} />)}
      </View>
    </Screen>
  );
}

type Props = NativeStackScreenProps<RootStackParamList, 'ListenChapter'>;

export function ListenChapterScreen({ route }: Props) {
  const chapterNum = route.params.chapter;
  if (!Number.isInteger(chapterNum) || chapterNum < 1 || chapterNum > TOTAL_CHAPTERS) return <NotFound message="That chapter does not exist." />;
  return <ListenChapterView key={chapterNum} chapterNum={chapterNum} />;
}

function ListenChapterView({ chapterNum }: { chapterNum: number }) {
  const { colors } = useTheme();
  const pb = useSyncExternalStore(audioController.subscribe, audioController.getState);
  const total = CHAPTER_VERSE_COUNTS[chapterNum - 1];
  // Coming back while this adhyay is still playing picks up at the shloka being heard.
  const resumed = pb.chapter === chapterNum && pb.verse !== null && pb.status !== 'idle';
  const [current, setCurrent] = useState(() => (resumed ? (pb.verse as number) : 1));
  const heard = resumed ? pb.verse : null;

  const jump = (verse: number) => {
    setCurrent(verse);
    void audioController.play(chapterNum, verse, { chapterMode: true });
  };

  return (
    <Screen style={{ gap: 12 }}>
      <ChapterListen chapter={chapterNum} total={total} current={current} onCurrent={setCurrent} />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 4 }}>
        <Headphones size={18} color={colors.accent} />
        <Text accessibilityRole="header" style={{ color: colors.text, fontSize: 16, fontWeight: '700' }}>
          Play from a shloka
        </Text>
      </View>
      <View style={{ gap: 8 }} accessibilityLabel={`Shlokas of adhyay ${chapterNum}`}>
        {Array.from({ length: total }, (_, i) => i + 1).map((v) => {
          const now = heard === v;
          return (
            <Pressable
              key={v}
              accessibilityRole="button"
              accessibilityLabel={`Play from shloka ${v}${now ? ', now playing' : ''}`}
              onPress={() => jump(v)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                minHeight: 56,
                paddingHorizontal: 16,
                borderRadius: 18,
                borderWidth: now ? 2 : 1,
                borderColor: now ? colors.accent : colors.border,
                backgroundColor: now ? colors.accentSoft : colors.surface,
                opacity: pressed ? 0.88 : 1,
              })}
            >
              <Text style={{ flex: 1, color: colors.text, fontSize: 17, fontWeight: '600' }}>
                Shloka <Text style={{ color: colors.accent, fontWeight: '700' }}>{v}</Text>
              </Text>
              {now ? (
                <View style={{ backgroundColor: colors.accent, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 2 }}>
                  <Text style={{ color: colors.onAccent, fontSize: 12, fontWeight: '700' }}>Playing</Text>
                </View>
              ) : (
                <Play size={16} color={colors.accent} fill={colors.accent} />
              )}
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}
