import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../theme/Text.tsx';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Bookmark, Check, CloudDownload } from 'lucide-react-native';
import type { Chapter } from '@shared/types.ts';
import { TOTAL_CHAPTERS } from '@shared/constants.ts';
import { chapterProgress } from '@shared/progress.ts';
import { adhyayaLabel } from '@shared/sanskrit.ts';
import { FONT } from '../theme/fonts.ts';
import { ChapterListen } from '../components/ChapterListen.tsx';
import { chapterStatus } from '@shared/content.ts';
import { content } from '../services/index.ts';
import { errorMessage } from '../hooks/useContent.ts';
import { useBookmarks, useDownloads, useProgress } from '../hooks/useStore.ts';
import { useTheme } from '../theme/ThemeContext.tsx';
import { useRootNav } from '../navigation/types.ts';
import type { RootStackParamList } from '../navigation/types.ts';
import { Card, ErrorState, ProgressBar, Screen, Skeleton, Txt } from '../components/ui.tsx';
import { ActivityIndicator } from 'react-native';
import NotFound from './NotFound.tsx';

type Props = NativeStackScreenProps<RootStackParamList, 'Chapter'>;

export default function ChapterScreen({ route }: Props) {
  const chapterNum = route.params.chapter;
  if (!Number.isInteger(chapterNum) || chapterNum < 1 || chapterNum > TOTAL_CHAPTERS) return <NotFound message="That chapter does not exist." />;
  return <ChapterView key={chapterNum} chapterNum={chapterNum} />;
}

function ChapterView({ chapterNum }: { chapterNum: number }) {
  const { colors } = useTheme();
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const { state: progress } = useProgress();
  const { isBookmarked } = useBookmarks();
  const { state: dl, manager } = useDownloads();

  useEffect(() => {
    let cancelled = false;
    setError(null);
    content
      .getChapter(chapterNum)
      .then((c) => !cancelled && setChapter(c))
      .catch((e) => !cancelled && setError(errorMessage(e, 'Could not load this chapter.')));
    return () => {
      cancelled = true;
    };
  }, [chapterNum, attempt]);

  if (error) {
    return (
      <Screen>
        <ErrorState message={error} onRetry={() => setAttempt((n) => n + 1)} offline />
      </Screen>
    );
  }
  if (!chapter) {
    return (
      <Screen>
        <Skeleton height={160} />
        <Skeleton height={240} />
      </Screen>
    );
  }

  const p = chapterProgress(progress, chapterNum);
  const available = dl.available[chapterNum] ?? 0;
  const status = chapterStatus(available, chapter.verses_count);
  const downloading = dl.running && dl.chapter === chapterNum;
  const live = dl.progress[chapterNum];

  return (
    <ChapterBody
      chapter={chapter}
      colors={colors}
      readCount={p.read}
      readTotal={p.total}
      available={available}
      status={status}
      downloading={downloading}
      liveDone={live?.done ?? 0}
      liveTotal={live?.total ?? chapter.verses_count}
      busy={dl.running}
      downloadError={dl.error && dl.chapter === null && status !== 'complete' ? dl.error : null}
      onDownload={() => void manager.downloadChapter(chapterNum)}
      isRead={(v) => progress.completed[String(chapterNum)]?.includes(v) ?? false}
      isMarked={(v) => isBookmarked(chapterNum, v)}
      lastVerse={progress.last?.chapter === chapterNum ? progress.last.verse : null}
    />
  );
}

function ChapterBody(props: {
  chapter: Chapter;
  colors: ReturnType<typeof useTheme>['colors'];
  readCount: number;
  readTotal: number;
  available: number;
  status: 'none' | 'partial' | 'complete';
  downloading: boolean;
  liveDone: number;
  liveTotal: number;
  busy: boolean;
  downloadError: string | null;
  onDownload: () => void;
  isRead: (verse: number) => boolean;
  isMarked: (verse: number) => boolean;
  lastVerse: number | null;
}) {
  const { chapter, colors, status } = props;
  const navigation = useRootNav();
  const [showAll, setShowAll] = useState(false);
  const [listening, setListening] = useState<number | null>(null);
  return (
    <Screen>
      <Card style={{ gap: 8, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}>
        <Text style={{ color: colors.accent, fontSize: 11, fontFamily: FONT.sanskrit, letterSpacing: 0.5 }}>{adhyayaLabel(chapter.chapter_number)}</Text>
        <Txt variant="title" style={{ fontFamily: FONT.sanskrit, lineHeight: 38 }}>{chapter.name}</Txt>
        <Text style={{ color: colors.textSecondary, fontStyle: 'italic', fontSize: 12, lineHeight: 18 }}>{chapter.transliteration}</Text>
        <Txt variant="body">
          {chapter.translation} · {chapter.meaning.en}
        </Txt>
        <Txt variant="muted" numberOfLines={showAll ? undefined : 3} style={{ paddingTop: 4 }}>
          {chapter.summary.en}
        </Txt>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: showAll }} onPress={() => setShowAll((v) => !v)} style={{ minHeight: 32, justifyContent: 'center', alignSelf: 'flex-start' }}>
          <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '500' }}>{showAll ? 'Show less' : 'Read more'}</Text>
        </Pressable>
        <View style={{ gap: 4, paddingTop: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Txt variant="tiny" style={{ fontSize: 12 }}>
              Progress
            </Txt>
            <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '500' }}>
              {props.readCount}/{props.readTotal} read
            </Text>
          </View>
          <View style={{ flexDirection: 'row' }}>
            <ProgressBar value={props.readTotal ? props.readCount / props.readTotal : 0} label={`Chapter ${chapter.chapter_number} progress`} />
          </View>
        </View>
        <View style={{ gap: 8, paddingTop: 8 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: status === 'complete' || props.busy, busy: props.downloading }}
            disabled={status === 'complete' || props.busy}
            onPress={props.onDownload}
            style={({ pressed }) => ({
              minHeight: 44,
              borderRadius: 22,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: props.downloading ? colors.surfaceHigh : colors.surfaceAlt,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              opacity: status === 'complete' ? 0.8 : pressed ? 0.85 : 1,
            })}
          >
            {props.downloading ? <ActivityIndicator size="small" color={colors.accent} /> : <CloudDownload size={18} strokeWidth={1.75} color={colors.accent} />}
            <Text style={{ color: props.downloading ? colors.text : colors.accent, fontSize: 14, fontWeight: '600' }}>
              {status === 'complete' ? 'Available offline' : props.downloading ? `Downloading ${props.liveDone}/${props.liveTotal}` : 'Download for offline'}
            </Text>
          </Pressable>
          {status === 'partial' && !props.downloading ? (
            <Txt variant="tiny" center>
              {props.available} of {chapter.verses_count} verses saved
            </Txt>
          ) : null}
          {props.downloadError ? (
            <Txt variant="tiny" center style={{ color: colors.danger }}>
              {props.downloadError}
            </Txt>
          ) : null}
        </View>
      </Card>

      <ChapterListen chapter={chapter.chapter_number} total={chapter.verses_count} onActiveVerse={setListening} />

      <View style={{ gap: 16, marginTop: 8 }}>
        <Txt variant="heading" accessibilityRole="header">
          Select verse ({chapter.verses_count} verses)
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {Array.from({ length: chapter.verses_count }, (_, i) => {
            const v = i + 1;
            const read = props.isRead(v);
            const marked = props.isMarked(v);
            const current = props.lastVerse === v;
            const heard = listening === v;
            const fg = current ? colors.onAccent : read ? colors.accent : colors.text;
            return (
              <Pressable
                key={v}
                accessibilityRole="button"
                accessibilityLabel={`Verse ${v}${read ? ', read' : ''}${marked ? ', bookmarked' : ''}${heard ? ', now playing' : ''}`}
                onPress={() => navigation.navigate('Verse', { chapter: chapter.chapter_number, verse: v })}
                style={({ pressed }) => ({
                  width: '23%',
                  minHeight: 52,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 10,
                  borderWidth: heard ? 2 : current ? 0 : 1,
                  borderColor: heard ? colors.accent : read ? colors.accent : colors.border,
                  backgroundColor: current ? colors.accent : read ? colors.surfaceAlt : colors.surface,
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                <Text style={{ color: fg, fontWeight: '600', fontSize: 14 }}>{v}</Text>
                {read && !current ? <Check size={12} color={colors.accent} style={{ position: 'absolute', right: 4, top: 4 }} /> : null}
                {marked ? <Bookmark size={12} color={fg} fill={fg} style={{ position: 'absolute', right: 4, bottom: 4 }} /> : null}
              </Pressable>
            );
          })}
        </View>
      </View>
    </Screen>
  );
}
