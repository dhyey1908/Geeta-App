import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../theme/Text.tsx';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Check, ChevronRight, CloudDownload } from 'lucide-react-native';
import type { Chapter } from '@shared/types.ts';
import { TOTAL_CHAPTERS } from '@shared/constants.ts';
import { chapterProgress } from '@shared/progress.ts';
import { FONT } from '../theme/fonts.ts';
import { chapterStatus } from '@shared/content.ts';
import { content } from '../services/index.ts';
import { errorMessage } from '../hooks/useContent.ts';
import { useBookmarks, useDownloads, useProgress, useSettings } from '../hooks/useStore.ts';
import { HeroTone, useTheme } from '../theme/ThemeContext.tsx';
import { OFFLINE_DOWNLOADS } from '../lib/features.ts';
import { useRootNav } from '../navigation/types.ts';
import type { RootStackParamList } from '../navigation/types.ts';
import { ErrorState, Screen, Skeleton } from '../components/ui.tsx';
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
  const { settings } = useSettings();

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
      summary={settings.preferredLanguage === 'hi' && chapter.summary.hi ? chapter.summary.hi : chapter.summary.en}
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
  summary: string;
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
  return (
    <Screen style={{ gap: 12 }}>
      <HeroTone>
        <ChapterHero
          chapter={chapter}
          summary={props.summary}
          readCount={props.readCount}
          readTotal={props.readTotal}
          showAll={showAll}
          onToggle={() => setShowAll((v) => !v)}
          status={status}
          downloading={props.downloading}
          busy={props.busy}
          liveDone={props.liveDone}
          liveTotal={props.liveTotal}
          available={props.available}
          downloadError={props.downloadError}
          onDownload={props.onDownload}
        />
      </HeroTone>

      {OFFLINE_DOWNLOADS ? (
        <Pressable accessibilityRole="link" onPress={() => navigation.navigate('Offline')} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', paddingHorizontal: 4 }}>
          <Text style={{ color: colors.accent, fontSize: 14, fontWeight: '600', textDecorationLine: 'underline' }}>Manage downloads</Text>
        </Pressable>
      ) : null}

      <View style={{ gap: 8 }} accessibilityLabel={`Verses of chapter ${chapter.chapter_number}`}>
        {Array.from({ length: chapter.verses_count }, (_, i) => i + 1).map((v) => {
          const read = props.isRead(v);
          const marked = props.isMarked(v);
          const current = props.lastVerse === v;
          return (
            <Pressable
              key={v}
              accessibilityRole="button"
              accessibilityLabel={`Shloka ${v}${read ? ', read' : ''}${marked ? ', bookmarked' : ''}`}
              onPress={() => navigation.navigate('Verse', { chapter: chapter.chapter_number, verse: v })}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                minHeight: 56,
                paddingHorizontal: 16,
                borderRadius: 18,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: current ? colors.accentSoft : colors.surface,
                opacity: pressed ? 0.88 : 1,
              })}
            >
              <Text style={{ flex: 1, color: colors.text, fontSize: 17, fontWeight: '600' }}>
                Shloka <Text style={{ color: colors.accent, fontWeight: '700' }}>{v}</Text>
              </Text>
              {current ? (
                <View style={{ backgroundColor: colors.accent, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 2 }}>
                  <Text style={{ color: colors.onAccent, fontSize: 12, fontWeight: '700' }}>Continue</Text>
                </View>
              ) : null}
              {read ? <Check size={20} strokeWidth={2.4} color={colors.success} /> : <ChevronRight size={18} strokeWidth={2.4} color={colors.accent} />}
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

function ChapterHero(props: {
  chapter: Chapter;
  summary: string;
  readCount: number;
  readTotal: number;
  showAll: boolean;
  onToggle: () => void;
  status: 'none' | 'partial' | 'complete';
  downloading: boolean;
  busy: boolean;
  liveDone: number;
  liveTotal: number;
  available: number;
  downloadError: string | null;
  onDownload: () => void;
}) {
  const { colors } = useTheme();
  const { chapter, status } = props;
  const ratio = props.readTotal ? props.readCount / props.readTotal : 0;
  return (
    <View style={{ borderRadius: 24, backgroundColor: colors.surface, paddingHorizontal: 20, paddingVertical: 18, gap: 8 }}>
      <Text style={{ color: colors.text, fontSize: 34, lineHeight: 46, fontFamily: FONT.sanskrit }}>{chapter.name}</Text>
      <Text style={{ color: colors.accent, fontSize: 15, fontWeight: '600' }}>
        {chapter.translation} · {chapter.verses_count} verses
      </Text>
      <Text numberOfLines={props.showAll ? undefined : 4} style={{ color: colors.textSecondary, fontSize: 15, lineHeight: 23 }}>
        {props.summary}
      </Text>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: props.showAll }} onPress={props.onToggle} style={{ minHeight: 32, justifyContent: 'center', alignSelf: 'flex-start' }}>
        <Text style={{ color: colors.accent, fontSize: 14, fontWeight: '600' }}>{props.showAll ? 'Show less' : 'Read more'}</Text>
      </Pressable>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={`Chapter ${chapter.chapter_number} progress`}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }}
        style={{ height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.surfaceHigh }}
      >
        <View style={{ height: '100%', width: `${ratio * 100}%`, backgroundColor: colors.accent }} />
      </View>
      <Text style={{ color: colors.text, fontSize: 14 }}>
        {props.readCount} of {props.readTotal} read
      </Text>
      {OFFLINE_DOWNLOADS ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: status === 'complete' || props.busy, busy: props.downloading }}
            disabled={status === 'complete' || props.busy}
            onPress={props.onDownload}
            style={({ pressed }) => ({ minHeight: 48, borderRadius: 24, borderWidth: 1.5, borderColor: colors.accent, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 4, opacity: status === 'complete' ? 0.8 : pressed ? 0.85 : 1 })}
          >
            {props.downloading ? <ActivityIndicator size="small" color={colors.accent} /> : status === 'complete' ? <Check size={18} color={colors.accent} /> : <CloudDownload size={18} strokeWidth={1.75} color={colors.accent} />}
            <Text style={{ color: colors.accent, fontSize: 15, fontWeight: '700' }}>
              {status === 'complete' ? 'Saved offline' : props.downloading ? `Downloading ${props.liveDone}/${props.liveTotal}` : 'Save offline'}
            </Text>
          </Pressable>
          {status === 'partial' && !props.downloading ? (
            <Text style={{ color: colors.textSecondary, fontSize: 12, textAlign: 'center' }}>
              {props.available} of {chapter.verses_count} verses saved
            </Text>
          ) : null}
          {props.downloadError ? <Text style={{ color: colors.danger, fontSize: 12, textAlign: 'center' }}>{props.downloadError}</Text> : null}
        </>
      ) : null}
    </View>
  );
}
