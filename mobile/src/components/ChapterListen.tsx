import { shlokaLines } from '@shared/text.ts';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Headphones } from 'lucide-react-native';
import { consumeAutoplay, neighbourVerse, requestAutoplay } from '@shared/player.ts';
import type { VerseRef } from '@shared/player.ts';
import { devanagariNumber, shlokaLabel } from '@shared/sanskrit.ts';
import { useAudioPlayer } from '../hooks/useAudioPlayer.ts';
import { useVerse } from '../hooks/useContent.ts';
import { useTheme } from '../theme/ThemeContext.tsx';
import { FONT } from '../theme/fonts.ts';
import { AudioControls } from './AudioPlayer.tsx';
import { ShlokaLines } from './VerseParts.tsx';
import { Button, Card, Skeleton, Txt } from './ui.tsx';

interface Props {
  chapter: number;
  total: number;
  /** The shloka shown and played; the screen owns it so the verse list can jump to another one. */
  current: number;
  onCurrent: (verse: number) => void;
}

/** Listen to a whole adhyay: every shloka is chanted in order, with the one being heard shown above. */
export function ChapterListen({ chapter, total, current, onCurrent }: Props) {
  const { colors } = useTheme();
  const [failed, setFailed] = useState(false);
  const player = useAudioPlayer(chapter, current, (ref: VerseRef) => onCurrent(ref.verse), { alwaysContinue: true });
  const { verse, loading } = useVerse(chapter, current);

  const prev = neighbourVerse(chapter, current, -1, false);
  const next = neighbourVerse(chapter, current, 1, false);
  const live = player.status === 'playing' || player.status === 'loading';

  const start = async () => {
    setFailed(false);
    if ((await player.play()) === 'failed') setFailed(true);
  };
  const startRef = useRef(start);
  startRef.current = start;

  // Arriving here from the previous shloka (the chapter keeps going) starts playing at once.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (consumeAutoplay(chapter, current)) void startRef.current();
    }, 0);
    return () => clearTimeout(timer);
  }, [chapter, current]);

  const step = (ref: VerseRef | null) => {
    if (!ref) return;
    if (live) requestAutoplay(ref.chapter, ref.verse);
    onCurrent(ref.verse);
  };
  const fromStart = () => {
    player.stop();
    if (current === 1) return void start();
    requestAutoplay(chapter, 1);
    onCurrent(1);
  };

  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 }}>
          <Headphones size={20} strokeWidth={1.75} color={colors.accent} />
          <Txt variant="body" style={{ fontSize: 16, fontWeight: '600' }} accessibilityRole="header">
            Listen to the whole adhyay
          </Txt>
        </View>
        <Txt variant="accent" accessibilityLiveRegion="polite" style={{ fontFamily: FONT.sanskrit, lineHeight: 20 }}>
          {shlokaLabel(current)} / {devanagariNumber(total)}
        </Txt>
      </View>

      <View style={{ borderRadius: 10, backgroundColor: colors.surfaceAlt, padding: 12 }}>
        {loading && !verse ? (
          <View style={{ gap: 8, alignItems: 'center' }} accessibilityLabel="Loading shloka">
            <Skeleton width="90%" height={20} />
            <Skeleton width="60%" height={20} />
          </View>
        ) : verse ? (
          <ShlokaLines lines={shlokaLines(verse.slok)} size={20} color={colors.accent} />
        ) : (
          <Txt variant="small" center>
            The shloka text is not available right now, but the chanting still plays.
          </Txt>
        )}
      </View>

      <AudioControls
        player={player}
        chapter={chapter}
        hideAutoNext
        onPlay={() => void start()}
        onPrev={prev ? () => step(prev) : undefined}
        onNext={next ? () => step(next) : undefined}
      />
      {failed ? (
        <Txt variant="small" style={{ color: colors.danger }} accessibilityRole="alert">
          This recording could not be played. Connect to the internet, or save this chapter’s audio above to listen offline.
        </Txt>
      ) : null}
      {current !== 1 ? (
        <View style={{ flexDirection: 'row' }}>
          <Button variant="secondary" onPress={fromStart}>
            Start from {shlokaLabel(1)}
          </Button>
        </View>
      ) : null}
    </Card>
  );
}
