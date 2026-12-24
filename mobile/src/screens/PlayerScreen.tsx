import { useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Check, ChevronDown, CloudDownload, Pause, Play, RefreshCw, Repeat, SkipBack, SkipForward } from 'lucide-react-native';
import { isValidVerseRef } from '@shared/constants.ts';
import { PLAYER_RATES, formatClock, neighbourVerse, progressRatio, rateLabel } from '@shared/player.ts';
import { RECITATION_FAILED_MESSAGE } from '@shared/audio.ts';
import { adhyayaLabel, devanagariNumber, shlokaLabel } from '@shared/sanskrit.ts';
import { shlokaLines } from '@shared/text.ts';
import { audioController } from '../lib/audioController.ts';
import { useChapters, useVerse } from '../hooks/useContent.ts';
import { useAudioPlayer } from '../hooks/useAudioPlayer.ts';
import { useChapterAudio } from '../hooks/useChapterAudio.ts';
import { useOnline } from '../hooks/useStore.ts';
import { OFFLINE_DOWNLOADS } from '../lib/features.ts';
import type { RootStackParamList } from '../navigation/types.ts';
import { Text } from '../theme/Text.tsx';
import { useTheme } from '../theme/ThemeContext.tsx';
import { FONT } from '../theme/fonts.ts';
import { ShlokaLines } from '../components/VerseParts.tsx';
import { Skeleton } from '../components/ui.tsx';
import NotFound from './NotFound.tsx';

type Props = NativeStackScreenProps<RootStackParamList, 'Player'>;

export default function PlayerScreen(props: Props) {
  const { chapter, verse } = props.route.params;
  if (!isValidVerseRef(chapter, verse)) return <NotFound message="That verse does not exist." />;
  return <PlayerView key={`${chapter}.${verse}`} {...props} />;
}

/** The full-screen "Now playing" view: the shloka on a dark panel with the transport, speed and offline controls. */
function PlayerView({ navigation, route }: Props) {
  const { chapter, verse: verseNum } = route.params;
  const { colors } = useTheme();
  const online = useOnline();
  const { chapters } = useChapters();
  const { verse } = useVerse(chapter, verseNum);
  const pb = useSyncExternalStore(audioController.subscribe, audioController.getState);
  const player = useAudioPlayer(chapter, verseNum, (ref) => navigation.replace('Player', { chapter: ref.chapter, verse: ref.verse }));
  const [barWidth, setBarWidth] = useState(0);

  const prev = neighbourVerse(chapter, verseNum, -1);
  const next = neighbourVerse(chapter, verseNum, 1);
  const name = chapters.find((c) => c.chapter_number === chapter)?.name;
  const playing = player.status === 'playing';
  const loading = player.status === 'loading';
  const failed = player.status === 'error';
  const whole = player.autoNext || (pb.chapter === chapter && pb.chapterMode);
  const lines = verse ? shlokaLines(verse.slok, devanagariNumber(verseNum)) : [];
  // No timing data exists for the recordings, so the gold line follows the share of the recording played so far.
  const activeLine = (playing || player.status === 'paused') && player.duration > 0 && lines.length > 0 ? Math.min(lines.length - 1, Math.floor((player.position / player.duration) * lines.length)) : -1;
  const ratio = progressRatio(player.position, player.duration);

  const go = (ref: { chapter: number; verse: number } | null) => {
    if (!ref) return;
    navigation.replace('Player', { chapter: ref.chapter, verse: ref.verse });
    void audioController.play(ref.chapter, ref.verse, { chapterMode: whole });
  };
  const cycleRate = () => player.setRate(PLAYER_RATES[(PLAYER_RATES.findIndex((r) => r === player.rate) + 1) % PLAYER_RATES.length]);
  const toggleWhole = () => {
    if (whole) {
      player.setAutoNext(false);
      audioController.setChapterMode(false);
    } else {
      player.setRepeat('off');
      player.setAutoNext(true);
    }
  };
  const toggleRepeat = () => {
    if (player.repeat === 'one') return player.setRepeat('off');
    // Repeating one shloka and playing the whole chapter exclude each other.
    player.setAutoNext(false);
    audioController.setChapterMode(false);
    player.setRepeat('one');
  };

  const panel = colors.heroPanel;
  const circle = (on: boolean) => ({ width: 48, height: 48, borderRadius: 24, alignItems: 'center' as const, justifyContent: 'center' as const, backgroundColor: on ? colors.gold : 'rgba(255,255,255,0.1)' });
  const rowStyle = { minHeight: 56, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, borderRadius: 16, backgroundColor: panel, paddingHorizontal: 16 };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.heroDeep }} contentContainerStyle={{ flexGrow: 1, gap: 16, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close player" onPress={() => navigation.goBack()} style={{ width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' }}>
          <ChevronDown size={24} strokeWidth={2.4} color={colors.onHero} />
        </Pressable>
        <Text style={{ flex: 1, textAlign: 'center', color: colors.gold, fontSize: 14, fontWeight: '600' }}>NOW PLAYING</Text>
        <View style={{ width: 34 }} />
      </View>

      <View style={{ alignItems: 'center', gap: 2 }}>
        <Text style={{ color: colors.onHero, fontSize: 22, lineHeight: 32, fontWeight: '700', fontFamily: FONT.sanskrit }}>
          {adhyayaLabel(chapter)} · {shlokaLabel(verseNum)}
        </Text>
        <Text style={{ color: colors.onHeroBody, fontSize: 14 }}>
          {name ? <Text style={{ fontFamily: FONT.sanskrit }}>{name}</Text> : null}
          {name ? ' · ' : ''}Sanskrit recitation
        </Text>
      </View>

      <View style={{ flex: 1, minHeight: 260, alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 28, backgroundColor: panel, paddingHorizontal: 12, paddingVertical: 20 }}>
        <Image source={require('../../assets/logo-full.png')} accessibilityIgnoresInvertColors style={{ width: 132, height: 132, borderRadius: 30, marginBottom: 14 }} />
        {verse ? (
          <ShlokaLines lines={lines} size={24} color={colors.onHero} activeLine={activeLine} />
        ) : (
          <View style={{ width: '75%', gap: 8 }} accessibilityLabel="Loading shloka">
            <Skeleton height={20} />
            <Skeleton width="66%" height={20} />
          </View>
        )}
      </View>

      {failed ? (
        <View accessibilityRole="alert" style={{ gap: 8, borderRadius: 16, backgroundColor: panel, padding: 14 }}>
          <Text style={{ color: colors.onHero, fontSize: 14, fontWeight: '600' }}>{player.error ?? RECITATION_FAILED_MESSAGE[online ? 'unavailable' : 'offline']}</Text>
          <Pressable accessibilityRole="button" onPress={() => void player.play()} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', borderRadius: 22, backgroundColor: colors.gold, paddingHorizontal: 20 }}>
            <RefreshCw size={16} color={colors.onGold} />
            <Text style={{ color: colors.onGold, fontSize: 14, fontWeight: '700' }}>Try again</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={{ gap: 6 }}>
        <Pressable
          accessibilityRole="adjustable"
          accessibilityLabel="Audio position"
          accessibilityValue={{ text: `${formatClock(player.position)} of ${formatClock(player.duration)}` }}
          disabled={player.duration <= 0}
          onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
          onPress={(e) => barWidth > 0 && player.seek((e.nativeEvent.locationX / barWidth) * player.duration)}
          style={{ paddingVertical: 17 }}
        >
          <View style={{ height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.2)' }}>
            <View style={{ height: 6, borderRadius: 3, width: `${ratio * 100}%`, backgroundColor: colors.gold }} />
          </View>
        </Pressable>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ color: colors.onHeroBody, fontSize: 13 }}>{formatClock(player.position)}</Text>
          <Text style={{ color: colors.onHeroBody, fontSize: 13 }}>{player.duration > 0 ? formatClock(player.duration) : '–:––'}</Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Repeat this shloka" accessibilityState={{ selected: player.repeat === 'one' }} onPress={toggleRepeat} style={circle(player.repeat === 'one')}>
          <Repeat size={22} color={player.repeat === 'one' ? colors.onGold : colors.onHero} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous shloka" disabled={!prev} onPress={() => go(prev)} style={{ width: 56, height: 56, alignItems: 'center', justifyContent: 'center', opacity: prev ? 1 : 0.4 }}>
          <SkipBack size={28} color={colors.onHero} fill={colors.onHero} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={loading ? 'Loading audio' : playing ? 'Pause' : 'Play'}
          onPress={() => (playing || loading ? player.pause() : player.status === 'paused' ? player.resume() : void player.play())}
          style={{ width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.gold }}
        >
          {loading ? <ActivityIndicator color={colors.onGold} /> : playing ? <Pause size={30} color={colors.onGold} fill={colors.onGold} /> : <Play size={30} color={colors.onGold} fill={colors.onGold} />}
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Next shloka" disabled={!next} onPress={() => go(next)} style={{ width: 56, height: 56, alignItems: 'center', justifyContent: 'center', opacity: next ? 1 : 0.4 }}>
          <SkipForward size={28} color={colors.onHero} fill={colors.onHero} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Playback speed ${rateLabel(player.rate)}, tap to change`} onPress={cycleRate} style={{ width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: colors.onHero, fontSize: 14, fontWeight: '700' }}>{rateLabel(player.rate)}</Text>
        </Pressable>
      </View>

      <View style={{ gap: 8 }}>
        <Pressable accessibilityRole="switch" accessibilityState={{ checked: whole }} onPress={toggleWhole} style={rowStyle}>
          <Text style={{ color: colors.onHero, fontSize: 16, fontWeight: '600' }}>Play whole chapter</Text>
          <View style={{ width: 44, height: 26, borderRadius: 13, paddingHorizontal: 3, justifyContent: 'center', alignItems: whole ? 'flex-end' : 'flex-start', backgroundColor: whole ? colors.gold : 'rgba(255,255,255,0.25)' }}>
            <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: whole ? colors.heroDeep : colors.onHero }} />
          </View>
        </Pressable>
        {OFFLINE_DOWNLOADS ? <SaveChapterRow chapter={chapter} online={online} rowStyle={rowStyle} /> : null}
      </View>
    </ScrollView>
  );
}

/** "Save chapter for offline" on the player. Switched off with the rest of the downloads (see lib/features.ts). */
function SaveChapterRow({ chapter, online, rowStyle }: { chapter: number; online: boolean; rowStyle: object }) {
  const { colors } = useTheme();
  const saved = useChapterAudio(chapter);
  const savedAll = saved.saved >= saved.total;
  return (
    <>
      <Pressable accessibilityRole="button" disabled={savedAll || saved.running || !online} onPress={() => void saved.download()} style={[rowStyle, { opacity: savedAll || saved.running || !online ? 0.8 : 1 }]}>
        <Text style={{ color: colors.onHero, fontSize: 16, fontWeight: '600', flexShrink: 1 }}>
          {savedAll ? 'Chapter saved for offline' : saved.running ? `Saving… ${saved.done}/${saved.total}` : saved.saved > 0 ? `Finish saving chapter · ${saved.saved}/${saved.total}` : 'Save chapter for offline'}
        </Text>
        {savedAll ? <Check size={22} color={colors.onHero} /> : saved.running ? <ActivityIndicator color={colors.onHero} /> : <CloudDownload size={22} color={colors.onHero} />}
      </Pressable>
      {saved.error ? (
        <Text accessibilityRole="alert" style={{ color: colors.gold, fontSize: 14, paddingHorizontal: 4 }}>
          {saved.error}
        </Text>
      ) : null}
      {!online && !savedAll ? <Text style={{ color: colors.onHeroBody, fontSize: 14, paddingHorizontal: 4 }}>You are offline. Connect to the internet to save this chapter.</Text> : null}
    </>
  );
}
