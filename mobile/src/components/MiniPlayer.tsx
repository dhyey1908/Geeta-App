import { useSyncExternalStore } from 'react';
import { ActivityIndicator, Image, Pressable, View } from 'react-native';
import { Pause, Play, X } from 'lucide-react-native';
import { progressRatio } from '@shared/player.ts';
import { verseRefLabel } from '@shared/sanskrit.ts';
import { audioController } from '../lib/audioController.ts';
import { navigationRef } from '../navigation/ref.ts';
import { Text } from '../theme/Text.tsx';
import { useTheme } from '../theme/ThemeContext.tsx';
import { FONT } from '../theme/fonts.ts';

interface Props {
  /** The screen this bar is shown on, so it can hide where the full player for the same shloka is. */
  screen?: { name: string; params?: object };
}

/**
 * A small bar for the chanting that keeps playing while the reader moves around the app. It is hidden on
 * the screen that already shows the full player for the same shloka (or the whole adhyay).
 */
export function MiniPlayer({ screen }: Props) {
  const { colors } = useTheme();
  const pb = useSyncExternalStore(audioController.subscribe, audioController.getState);
  if (pb.chapter === null || pb.verse === null || pb.status === 'idle') return null;
  const params = (screen?.params ?? {}) as { chapter?: number; verse?: number };
  if (screen?.name === 'Verse' && params.chapter === pb.chapter && params.verse === pb.verse) return null;
  if (screen?.name === 'Player') return null;
  if (screen?.name === 'ListenChapter' && pb.chapterMode && params.chapter === pb.chapter) return null;

  const loading = pb.status === 'loading';
  const playing = pb.status === 'playing';
  const failed = pb.status === 'error';
  const chapter = pb.chapter;
  const verse = pb.verse;

  return (
    <View accessibilityLabel="Now playing" style={{ backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border }}>
      <View style={{ height: 2, backgroundColor: colors.surfaceHigh }}>
        <View style={{ height: 2, width: `${progressRatio(pb.position, pb.duration) * 100}%`, backgroundColor: colors.accent }} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 6 }}>
        <Image source={require('../../assets/logo-small.png')} style={{ width: 40, height: 40, borderRadius: 10 }} accessibilityIgnoresInvertColors />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open player for ${verseRefLabel(chapter, verse)}`}
          onPress={() => navigationRef.isReady() && (pb.chapterMode ? navigationRef.navigate('ListenChapter', { chapter }) : navigationRef.navigate('Player', { chapter, verse }))}
          style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}
        >
          <Text style={{ color: colors.textSecondary, fontSize: 11, fontFamily: FONT.bodyMedium }}>{failed ? 'Recording stopped' : 'Now chanting'}</Text>
          <Text numberOfLines={1} style={{ color: colors.text, fontSize: 14, fontFamily: FONT.sanskrit, lineHeight: 22 }}>
            {verseRefLabel(chapter, verse)}
          </Text>
        </Pressable>
        {!failed ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={loading ? 'Loading audio' : playing ? 'Pause' : 'Play'}
            onPress={() => (playing || loading ? audioController.pause() : audioController.resume())}
            style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent }}
          >
            {loading ? <ActivityIndicator color={colors.onAccent} /> : playing ? <Pause size={20} color={colors.onAccent} fill={colors.onAccent} /> : <Play size={20} color={colors.onAccent} fill={colors.onAccent} />}
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="button" accessibilityLabel="Stop and close player" onPress={() => audioController.stop()} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <X size={20} color={colors.textSecondary} />
        </Pressable>
      </View>
    </View>
  );
}
