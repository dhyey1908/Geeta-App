import { useEffect, useLayoutEffect, useRef } from 'react';
import type { GestureResponderEvent } from 'react-native';
import { Pressable, View } from 'react-native';
import { Text } from '../theme/Text.tsx';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CheckCircle2, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { CHAPTER_VERSE_COUNTS, TOTAL_CHAPTERS, isValidVerseRef, verseCount } from '@shared/constants.ts';
import { orderedTranslationLanguages } from '@shared/settings.ts';
import { devanagariNumber, shlokaLabel } from '@shared/sanskrit.ts';
import { FONT } from '../theme/fonts.ts';
import { useGujarati, useVerse } from '../hooks/useContent.ts';
import { useProgress, useSettings } from '../hooks/useStore.ts';
import { useRootNav } from '../navigation/types.ts';
import type { RootStackParamList } from '../navigation/types.ts';
import { BookmarkButton, ShareButton } from '../components/common.tsx';
import { CommentarySection, ListenCard, SlokaCard, TranslationsSection } from '../components/VerseParts.tsx';
import { VerseNotes } from '../components/Notes.tsx';
import { Card, ErrorState, IconButton, Screen, Skeleton, Txt } from '../components/ui.tsx';
import { useTheme } from '../theme/ThemeContext.tsx';
import NotFound from './NotFound.tsx';

type Props = NativeStackScreenProps<RootStackParamList, 'Verse'>;

function neighbour(chapter: number, verse: number, dir: 1 | -1): { chapter: number; verse: number } | null {
  const next = verse + dir;
  if (next >= 1 && next <= verseCount(chapter)) return { chapter, verse: next };
  const nextChapter = chapter + dir;
  if (nextChapter < 1 || nextChapter > TOTAL_CHAPTERS) return null;
  return { chapter: nextChapter, verse: dir === 1 ? 1 : CHAPTER_VERSE_COUNTS[nextChapter - 1] };
}

export default function VerseScreen({ route }: Props) {
  const { chapter, verse } = route.params;
  if (!isValidVerseRef(chapter, verse)) return <NotFound message="That verse does not exist." />;
  return <VerseView chapter={chapter} verseNum={verse} />;
}

function VerseView({ chapter, verseNum }: { chapter: number; verseNum: number }) {
  const nav = useRootNav();
  const { colors } = useTheme();
  const { verse, loading, error, retry } = useVerse(chapter, verseNum);
  const { settings } = useSettings();
  const progress = useProgress();
  const gu = useGujarati(verse, settings.visibleTranslations.gu);
  const read = progress.isRead(chapter, verseNum);
  const prev = neighbour(chapter, verseNum, -1);
  const next = neighbour(chapter, verseNum, 1);
  const touch = useRef<{ x: number; y: number } | null>(null);

  // Replace (not push) so paging through verses does not grow the back stack.
  const goto = (ref: { chapter: number; verse: number } | null) => ref && nav.replace('Verse', ref);

  // Remember the last visited verse for "Continue reading".
  const { setLast } = progress;
  useEffect(() => {
    setLast(chapter, verseNum);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapter, verseNum]);

  // Design: "< Verse 47 of 72 >" in the header.
  useLayoutEffect(() => {
    nav.setOptions({
      headerTitle: () => (
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <IconButton icon={ChevronLeft} label="Previous verse" disabled={!prev} onPress={() => goto(prev)} />
          <Txt variant="body" style={{ fontFamily: FONT.sanskrit }}>
            {shlokaLabel(verseNum)} / {devanagariNumber(verseCount(chapter))}
          </Txt>
          <IconButton icon={ChevronRight} label="Next verse" disabled={!next} onPress={() => goto(next)} />
        </View>
      ),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapter, verseNum]);

  const onTouchStart = (e: GestureResponderEvent) => {
    touch.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
  };
  const onTouchEnd = (e: GestureResponderEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const dx = e.nativeEvent.pageX - start.x;
    const dy = e.nativeEvent.pageY - start.y;
    if (Math.abs(dx) > 90 && Math.abs(dy) < 40) goto(dx < 0 ? next : prev);
  };

  return (
    <Screen>
      <View onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} style={{ gap: 24 }}>
        {loading && !verse ? (
          <View style={{ gap: 16 }} accessibilityLabel="Loading verse">
            <Skeleton height={190} radius={14} />
            <Skeleton height={110} radius={14} />
            <Skeleton height={110} radius={14} />
          </View>
        ) : error || !verse ? (
          <Card>
            <ErrorState message={error ?? 'Verse not found.'} onRetry={retry} offline={/offline/i.test(error ?? '')} />
          </Card>
        ) : (
          <View key={`${chapter}.${verseNum}`} style={{ gap: 24 }}>
            <SlokaCard verse={verse} showTransliteration={settings.showTransliteration} />

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
              <View style={{ flexDirection: 'row', gap: 4 }}>
                <BookmarkButton outlined chapter={chapter} verse={verseNum} slok={verse.slok} />
                <ShareButton outlined chapter={chapter} verse={verseNum} />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={read ? 'Marked as read. Tap to mark as unread' : 'Mark as read'}
                accessibilityState={{ selected: read }}
                onPress={() => (read ? progress.unmarkRead(chapter, verseNum) : progress.markRead(chapter, verseNum))}
                style={({ pressed }) => ({
                  minHeight: 44,
                  borderRadius: 22,
                  paddingHorizontal: 16,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  backgroundColor: read ? colors.surface : colors.accent,
                  borderWidth: read ? 1 : 0,
                  borderColor: colors.border,
                  opacity: pressed ? 0.85 : 1,
                })}
              >
                <CheckCircle2 size={18} color={read ? colors.accent : colors.onAccent} />
                <Text style={{ color: read ? colors.accent : colors.onAccent, fontSize: 12, fontWeight: '500' }}>{read ? 'Read' : 'Mark as read'}</Text>
              </Pressable>
            </View>

            <TranslationsSection verse={verse} order={orderedTranslationLanguages(settings)} gujarati={gu.state} onRetryGujarati={gu.retry} />

            <ListenCard verse={verse} gujarati={gu.state} onNavigate={goto} />
            <Pressable accessibilityRole="button" onPress={() => nav.navigate('Player', { chapter, verse: verseNum })} style={{ minHeight: 44, alignSelf: 'center', justifyContent: 'center', paddingHorizontal: 12 }}>
              <Text style={{ color: colors.accent, fontSize: 14, fontWeight: '600', textDecorationLine: 'underline' }}>Open full player</Text>
            </Pressable>
            <CommentarySection key={`c-${chapter}.${verseNum}`} verse={verse} defaultAuthor={settings.commentaryAuthor} />
            <VerseNotes chapter={chapter} verse={verseNum} />
          </View>
        )}

        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[
              { ref: prev, label: prev ? `← ${prev.chapter}.${prev.verse}` : '← Start' },
              { ref: next, label: next ? `${next.chapter}.${next.verse} →` : 'End →' },
            ].map(({ ref, label }) => (
              <Pressable
                key={label}
                accessibilityRole="button"
                accessibilityState={{ disabled: !ref }}
                disabled={!ref}
                onPress={() => goto(ref)}
                style={({ pressed }) => ({
                  flex: 1,
                  minHeight: 44,
                  borderRadius: 22,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.surface,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: !ref ? 0.5 : pressed ? 0.85 : 1,
                })}
              >
                <Text style={{ color: colors.text, fontSize: 14, fontWeight: '600' }}>{label}</Text>
              </Pressable>
            ))}
          </View>
          <Txt variant="muted" center>
            Swipe left or right to change verse
          </Txt>
        </View>
      </View>
    </Screen>
  );
}
