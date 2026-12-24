import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../theme/Text.tsx';
import { BookOpen, Bookmark, CheckCircle2, Compass, Sparkles, StickyNote } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import type { Chapter, DailyShloka } from '@shared/types.ts';
import { CHAPTER_VERSE_COUNTS } from '@shared/constants.ts';
import { SANSKRIT_LABELS as SA, adhyayaShort, shlokaCountLabel, verseRefLabel } from '@shared/sanskrit.ts';
import { FONT } from '../theme/fonts.ts';
import { CompactAudioPlayer } from './AudioPlayer.tsx';
import { useAudioPlayer } from '../hooks/useAudioPlayer.ts';
import { chapterProgress, continueTarget, overallProgress } from '@shared/progress.ts';
import { primaryTranslation } from '@shared/verseContent.ts';
import { truncate } from '@shared/text.ts';
import { useDailyShloka, useGujarati, useVerse } from '../hooks/useContent.ts';
import { useProgress, useSettings } from '../hooks/useStore.ts';
import { useRootNav } from '../navigation/types.ts';
import { SERIF, useTheme } from '../theme/ThemeContext.tsx';
import { BookmarkButton, ShareButton } from './common.tsx';
import { BodyText, SanskritText } from './VerseParts.tsx';
import { Button, Card, ErrorState, ProgressBar, Skeleton, Txt } from './ui.tsx';

/** Chanting audio for the Daily Shloka. */
function DailyAudio({ chapter, verse }: { chapter: number; verse: number }) {
  const player = useAudioPlayer(chapter, verse);
  const [failed, setFailed] = useState(false);
  const start = async () => {
    setFailed(false);
    if ((await player.play()) === 'failed') setFailed(true);
  };
  return <CompactAudioPlayer player={player} failed={failed} onPlay={() => void start()} />;
}

function DailyBody({ daily }: { daily: DailyShloka }) {
  const { colors } = useTheme();
  const nav = useRootNav();
  const { verse, loading, error, retry } = useVerse(daily.chapter, daily.verse);
  const { settings } = useSettings();
  const { state: gu } = useGujarati(verse, settings.preferredLanguage === 'gu');

  let translation = '';
  let attribution = '';
  let lang: 'hi' | 'gu' | 'en' = 'hi';
  if (verse) {
    if (settings.preferredLanguage === 'gu' && gu.status === 'ready') {
      translation = gu.text;
      attribution = 'Gujarati (machine translated)';
      lang = 'gu';
    } else {
      lang = settings.preferredLanguage === 'en' ? 'en' : 'hi';
      translation = primaryTranslation(verse, lang)?.text ?? '';
    }
  }

  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.surfaceAlt, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 }}>
          <Sparkles size={15} strokeWidth={1.75} color={colors.accent} />
          <Txt variant="accent" style={{ fontFamily: FONT.sanskrit }}>{SA.dailyShloka}</Txt>
        </View>
        <Txt variant="tiny" style={{ fontSize: 12, fontFamily: FONT.sanskrit }}>
          {verseRefLabel(daily.chapter, daily.verse)}
        </Txt>
      </View>
      {loading && !verse ? (
        <View style={{ gap: 8, alignItems: 'center' }} accessibilityLabel="Loading daily shloka">
          <Skeleton width="90%" height={20} />
          <Skeleton width="70%" height={20} />
          <Skeleton height={14} style={{ marginTop: 12 }} />
        </View>
      ) : error || !verse ? (
        <ErrorState message={error ?? 'Could not load the daily shloka.'} onRetry={retry} offline={/offline/i.test(error ?? '')} />
      ) : (
        <View style={{ gap: 16 }}>
          <View style={{ paddingVertical: 4 }}>
            <SanskritText>{verse.slok}</SanskritText>
          </View>
          <DailyAudio key={`${verse.chapter}.${verse.verse}`} chapter={verse.chapter} verse={verse.verse} />
          {translation ? (
            <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 16, gap: 4 }}>
              <BodyText lang={lang}>{truncate(translation, 260)}</BodyText>
              {attribution ? <Txt variant="tiny">— {attribution}</Txt> : null}
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', marginLeft: -8 }}>
              <BookmarkButton chapter={verse.chapter} verse={verse.verse} slok={verse.slok} />
              <ShareButton chapter={verse.chapter} verse={verse.verse} />
            </View>
            <Button onPress={() => nav.navigate('Verse', { chapter: verse.chapter, verse: verse.verse })}>Study Shloka</Button>
          </View>
        </View>
      )}
    </View>
  );
}

export function DailyShlokaCard() {
  const { colors } = useTheme();
  const daily = useDailyShloka();
  return (
    <Card style={{ borderColor: colors.accent, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}>
      {/* Faint Om watermark (daily shloka card only) */}
      <Text
        accessibilityElementsHidden
        importantForAccessibility="no"
        style={{ position: 'absolute', right: 6, top: -14, fontSize: 96, lineHeight: 120, color: colors.accent, opacity: 0.05 }}
      >
        ॐ
      </Text>
      {daily ? (
        <DailyBody key={daily.date} daily={daily} />
      ) : (
        <View style={{ gap: 8 }} accessibilityLabel="Loading daily shloka">
          <Skeleton width="33%" height={20} />
          <Skeleton height={20} />
        </View>
      )}
    </Card>
  );
}

export function ContinueReadingCard({ chapters }: { chapters: readonly Chapter[] }) {
  const nav = useRootNav();
  const { colors } = useTheme();
  const { state } = useProgress();
  const target = continueTarget(state);
  const overall = overallProgress(state);

  if (!target) {
    return (
      <Card style={{ gap: 12 }}>
        <View style={{ gap: 4 }}>
          <Txt variant="heading" style={{ fontSize: 17 }}>
            Start your journey
          </Txt>
          <Txt variant="muted">Begin with Chapter 1, the Arjuna Vishada Yoga.</Txt>
        </View>
        <Button onPress={() => nav.navigate('Verse', { chapter: 1, verse: 1 })} style={{ alignSelf: 'flex-start' }}>
          Begin reading
        </Button>
      </Card>
    );
  }
  const chapter = chapters.find((c) => c.chapter_number === target.chapter);
  return (
    <Card style={{ gap: 8 }}>
      <Text style={{ color: colors.accent, fontSize: 11, fontWeight: '500', letterSpacing: 1, textTransform: 'uppercase' }}>Continue reading</Text>
      <Txt variant="heading" style={{ fontSize: 18, lineHeight: 28, fontFamily: FONT.sanskrit }}>
        {verseRefLabel(target.chapter, target.verse)}
        {chapter ? ` · ${chapter.name}` : ''}
      </Txt>
      <View style={{ flexDirection: 'row' }}>
        <ProgressBar value={overall.read / overall.total} label="Overall reading progress" />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 4 }}>
        <Txt variant="muted" style={{ flexShrink: 1 }}>
          {overall.read} of {overall.total} verses read ({overall.percent}%)
        </Txt>
        <Button variant="secondary" onPress={() => nav.navigate('Verse', { chapter: target.chapter, verse: target.verse })} style={{ paddingHorizontal: 16 }}>
          {target.atEnd ? 'Read again' : 'Continue'}
        </Button>
      </View>
    </Card>
  );
}

export function ProgressSummary() {
  const { colors } = useTheme();
  const { state } = useProgress();
  const overall = overallProgress(state);
  return (
    <View style={{ gap: 8, backgroundColor: colors.surfaceAlt, borderColor: colors.border, borderWidth: 1, borderRadius: 14, padding: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <Text style={{ color: colors.text, fontSize: 28, lineHeight: 34, fontFamily: SERIF }}>{overall.percent}%</Text>
        <Txt variant="tiny" style={{ fontSize: 12 }}>
          Overall journey
        </Txt>
      </View>
      <View style={{ flexDirection: 'row' }}>
        <ProgressBar value={overall.read / overall.total} label="Overall Bhagavad Gita reading progress" />
      </View>
      <View style={{ flexDirection: 'row', gap: 16, paddingTop: 4 }}>
        <View style={{ flex: 1 }}>
          <Txt variant="muted">Verses read</Txt>
          <Txt variant="body" style={{ fontSize: 16, fontWeight: '600' }}>
            {overall.read} / {overall.total}
          </Txt>
        </View>
        <View style={{ flex: 1 }}>
          <Txt variant="muted">Chapters completed</Txt>
          <Txt variant="body" style={{ fontSize: 16, fontWeight: '600' }}>
            {overall.completedChapters} / {overall.totalChapters}
          </Txt>
        </View>
      </View>
    </View>
  );
}

export function QuickLinks() {
  const nav = useRootNav();
  const { colors } = useTheme();
  const items: Array<{ label: string; icon: LucideIcon; go: () => void }> = [
    { label: 'Chapters', icon: BookOpen, go: () => nav.navigate('Tabs', { screen: 'Read' }) },
    { label: 'Life Wisdom', icon: Compass, go: () => nav.navigate('Tabs', { screen: 'Explore' }) },
    { label: 'Bookmarks', icon: Bookmark, go: () => nav.navigate('Tabs', { screen: 'Saved', params: { tab: 'bookmarks' } }) },
    { label: 'My Notes', icon: StickyNote, go: () => nav.navigate('Tabs', { screen: 'Saved', params: { tab: 'notes' } }) },
  ];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {items.map(({ label, icon: Icon, go }) => (
        <Pressable
          key={label}
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={go}
          style={({ pressed }) => ({
            flexBasis: '48%',
            flexGrow: 1,
            minHeight: 76,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            padding: 16,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: pressed ? colors.accent : colors.border,
            backgroundColor: colors.surface,
          })}
        >
          <Icon size={22} strokeWidth={1.75} color={colors.accent} />
          <Txt variant="body" style={{ fontSize: 16, fontWeight: '600', flexShrink: 1 }}>
            {label}
          </Txt>
        </Pressable>
      ))}
    </View>
  );
}

function ChapterPill({ n }: { n: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
      <Text style={{ color: colors.accent, fontSize: 11, fontFamily: FONT.sanskrit }}>{adhyayaShort(n)}</Text>
    </View>
  );
}

/** Compact chapter card used on Home: pill, completion state, English title, verse count and meaning. */
export function ChapterCard({ chapter }: { chapter: Chapter }) {
  const nav = useRootNav();
  const { colors } = useTheme();
  const { state } = useProgress();
  const p = chapterProgress(state, chapter.chapter_number);
  return (
    <Card
      accessibilityLabel={`Chapter ${chapter.chapter_number}, ${chapter.translation}`}
      onPress={() => nav.navigate('Chapter', { chapter: chapter.chapter_number })}
      style={{ gap: 4 }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <ChapterPill n={chapter.chapter_number} />
        {p.complete ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <CheckCircle2 size={15} color={colors.success} />
            <Text style={{ color: colors.success, fontSize: 11, fontFamily: FONT.sanskrit }}>{SA.completed}</Text>
          </View>
        ) : (
          <Txt variant="muted">
            {p.read}/{p.total}
          </Txt>
        )}
      </View>
      <Txt variant="heading" style={{ fontSize: 18, lineHeight: 28, fontFamily: FONT.sanskrit }}>
        {chapter.name}
      </Txt>
      <Txt variant="muted">
        <Text style={{ fontFamily: FONT.sanskrit }}>{shlokaCountLabel(CHAPTER_VERSE_COUNTS[chapter.chapter_number - 1])}</Text> · {chapter.translation}
      </Txt>
    </Card>
  );
}

/** Full chapter row used on the Read tab: transliteration, meaning and a per-chapter progress bar. */
export function ReadChapterCard({ chapter }: { chapter: Chapter }) {
  const nav = useRootNav();
  const { colors } = useTheme();
  const { state } = useProgress();
  const p = chapterProgress(state, chapter.chapter_number);
  const ratio = p.total ? p.read / p.total : 0;
  return (
    <Card
      accessibilityLabel={`Chapter ${chapter.chapter_number}, ${chapter.translation}`}
      onPress={() => nav.navigate('Chapter', { chapter: chapter.chapter_number })}
      style={{ gap: 4 }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <ChapterPill n={chapter.chapter_number} />
          <Txt variant="muted" style={{ fontFamily: FONT.sanskrit }}>{shlokaCountLabel(CHAPTER_VERSE_COUNTS[chapter.chapter_number - 1])}</Txt>
        </View>
        {p.complete ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <CheckCircle2 size={15} color={colors.success} />
            <Text style={{ color: colors.success, fontSize: 11, fontFamily: FONT.sanskrit }}>{SA.completed}</Text>
          </View>
        ) : null}
      </View>
      <Txt variant="heading" style={{ fontSize: 18, lineHeight: 28, fontFamily: FONT.sanskrit }}>
        {chapter.name}
      </Txt>
      <Text style={{ color: colors.textSecondary, fontStyle: 'italic', fontSize: 12, lineHeight: 18 }}>{chapter.transliteration}</Text>
      <Txt variant="muted">
        {chapter.translation} · {chapter.meaning.en}
      </Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 4 }}>
        <View
          accessibilityRole="progressbar"
          accessibilityLabel={`Chapter ${chapter.chapter_number} progress`}
          accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }}
          style={{ flex: 1, height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: colors.surfaceHigh }}
        >
          <View style={{ height: '100%', width: `${ratio * 100}%`, backgroundColor: p.complete ? colors.success : colors.accent }} />
        </View>
        <Text style={{ color: p.complete ? colors.success : colors.textSecondary, fontSize: 11, fontWeight: '500' }}>
          {p.read}/{p.total}
        </Text>
      </View>
    </Card>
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
