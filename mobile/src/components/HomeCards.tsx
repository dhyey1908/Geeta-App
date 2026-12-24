import { Pressable, View } from 'react-native';
import { Text } from '../theme/Text.tsx';
import { ChevronRight } from 'lucide-react-native';
import type { Chapter } from '@shared/types.ts';
import { CHAPTER_VERSE_COUNTS } from '@shared/constants.ts';
import { devanagariNumber } from '@shared/sanskrit.ts';
import { FONT } from '../theme/fonts.ts';
import { chapterProgress, overallProgress } from '@shared/progress.ts';
import { useProgress } from '../hooks/useStore.ts';
import { useRootNav } from '../navigation/types.ts';
import { useTheme } from '../theme/ThemeContext.tsx';
import { Card, ProgressBar, Skeleton, Txt } from './ui.tsx';

/** One chapter on the Chapters tab: number tile, name, English title and verse count, and a progress bar. */
export function ReadChapterCard({ chapter }: { chapter: Chapter }) {
  const nav = useRootNav();
  const { colors } = useTheme();
  const { state } = useProgress();
  const n = chapter.chapter_number;
  const p = chapterProgress(state, n);
  const ratio = p.total ? p.read / p.total : 0;
  const started = p.read > 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Chapter ${n}, ${chapter.translation}, ${CHAPTER_VERSE_COUNTS[n - 1]} verses`}
      onPress={() => nav.navigate('Chapter', { chapter: n })}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 76, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, opacity: pressed ? 0.9 : 1 })}
    >
      <View style={{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: started ? colors.gold : colors.surfaceAlt }}>
        <Text style={{ color: started ? colors.onGold : colors.accent, fontSize: 20, fontWeight: '700', fontFamily: FONT.sanskrit }}>{devanagariNumber(n)}</Text>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ color: colors.text, fontSize: 17, lineHeight: 26, fontWeight: '600', fontFamily: FONT.sanskrit }}>
          {chapter.name}
        </Text>
        <Text numberOfLines={1} style={{ color: colors.textSecondary, fontSize: 13 }}>
          {chapter.translation} · {CHAPTER_VERSE_COUNTS[n - 1]} verses
        </Text>
        <View
          accessibilityRole="progressbar"
          accessibilityLabel={`Chapter ${n} progress`}
          accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }}
          style={{ height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: colors.surfaceHigh, marginTop: 6 }}
        >
          <View style={{ height: '100%', width: `${ratio * 100}%`, backgroundColor: colors.progress }} />
        </View>
      </View>
      <ChevronRight size={18} strokeWidth={2.4} color={colors.accent} />
    </Pressable>
  );
}

/** Compact overall-progress strip shown at the top of the Read tab. */
export function ReadingProgressStrip() {
  const { colors } = useTheme();
  const { state } = useProgress();
  const overall = overallProgress(state);
  return (
    <View style={{ gap: 8, backgroundColor: colors.surfaceAlt, borderColor: colors.border, borderWidth: 1, borderRadius: 14, padding: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Txt variant="body" style={{ fontWeight: '600' }}>
          Reading progress
        </Txt>
        <Txt variant="accent">
          {overall.read} / {overall.total} · {overall.percent}%
        </Txt>
      </View>
      <View style={{ flexDirection: 'row' }}>
        <ProgressBar value={overall.read / overall.total} label="Overall Bhagavad Gita reading progress" />
      </View>
    </View>
  );
}

export function ChaptersSkeleton({ count = 4 }: { count?: number }) {
  return (
    <View style={{ gap: 8 }} accessibilityLabel="Loading chapters">
      {Array.from({ length: count }, (_, i) => (
        <Card key={i} style={{ gap: 8 }}>
          <Skeleton width="33%" height={16} />
          <Skeleton width="66%" height={20} />
          <Skeleton height={14} />
        </Card>
      ))}
    </View>
  );
}
