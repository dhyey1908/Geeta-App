import { useEffect, useState } from 'react';
import type { GestureResponderEvent } from 'react-native';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text } from '../theme/Text.tsx';
import { CheckCircle2, Download, Pause, Play, Repeat, Repeat1, RotateCcw, SkipBack, SkipForward, Trash2 } from 'lucide-react-native';
import { CHAPTER_VERSE_COUNTS } from '@shared/constants.ts';
import type { AudioUsage } from '@shared/audioCache.ts';
import { PLAYER_RATES, formatBytes, formatClock, progressRatio, rateLabel } from '@shared/player.ts';
import type { AudioPlayerApi } from '../hooks/useAudioPlayer.ts';
import { useChapterAudio } from '../hooks/useChapterAudio.ts';
import { audioStore } from '../lib/audioLibrary.ts';
import { OFFLINE_DOWNLOADS } from '../lib/features.ts';
import { useTheme } from '../theme/ThemeContext.tsx';
import { Button, Card, ConfirmDialog, IconButton, Toggle, Txt } from './ui.tsx';

/** Tap or drag to seek. Shows how much has played. */
function SeekBar({ player }: { player: AudioPlayerApi }) {
  const { colors } = useTheme();
  const { position, duration, seek } = player;
  const [width, setWidth] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const ready = duration > 0;
  const shown = drag ?? progressRatio(position, duration);
  const at = (e: GestureResponderEvent) => (width > 0 ? Math.max(0, Math.min(1, e.nativeEvent.locationX / width)) : 0);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Text style={{ width: 36, textAlign: 'right', fontSize: 11, color: colors.textSecondary }}>{formatClock(drag === null ? position : drag * duration)}</Text>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Audio position"
        accessibilityValue={{ text: `${formatClock(position)} of ${formatClock(duration)}` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => {
          if (!ready) return;
          seek(position + (e.nativeEvent.actionName === 'increment' ? 5 : -5));
        }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => ready}
        onMoveShouldSetResponder={() => ready}
        onResponderGrant={(e) => setDrag(at(e))}
        onResponderMove={(e) => setDrag(at(e))}
        onResponderRelease={(e) => {
          seek(at(e) * duration);
          setDrag(null);
        }}
        onResponderTerminate={() => setDrag(null)}
        style={{ flex: 1, height: 28, justifyContent: 'center', opacity: ready ? 1 : 0.6 }}
      >
        <View style={{ height: 4, borderRadius: 2, backgroundColor: colors.border, overflow: 'hidden' }}>
          <View style={{ height: '100%', width: `${shown * 100}%`, backgroundColor: colors.accent }} />
        </View>
        <View pointerEvents="none" style={{ position: 'absolute', left: `${shown * 100}%`, marginLeft: -7, width: 14, height: 14, borderRadius: 7, backgroundColor: colors.accent, borderWidth: 2, borderColor: colors.bg }} />
      </View>
      <Text style={{ width: 36, fontSize: 11, color: colors.textSecondary }}>{formatClock(duration)}</Text>
    </View>
  );
}

/** Download or remove the offline copy of one chapter's recordings. */
export function ChapterAudioDownload({ chapter, onChanged }: { chapter: number; onChanged?: () => void }) {
  const { colors } = useTheme();
  const a = useChapterAudio(chapter, onChanged);
  const complete = a.saved >= a.total;
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Txt variant="muted" style={{ flex: 1 }}>
          {a.running ? `Saving audio… ${a.done}/${a.total}` : complete ? 'Chapter audio saved offline' : a.saved > 0 ? `${a.saved} of ${a.total} recordings saved offline` : 'Save this chapter’s audio for offline listening'}
        </Txt>
        {a.running ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Cancel audio download" onPress={a.cancel} style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' }}>
            <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '500' }}>Cancel</Text>
          </Pressable>
        ) : complete ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove saved audio of chapter ${chapter}`} onPress={() => void a.remove()} style={{ minHeight: 44, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Trash2 size={14} color={colors.textSecondary} />
            <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '500' }}>Remove</Text>
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Save the audio of chapter ${chapter} for offline use`}
            onPress={() => void a.download()}
            style={{ minHeight: 44, paddingHorizontal: 12, borderRadius: 18, backgroundColor: colors.surfaceAlt, flexDirection: 'row', alignItems: 'center', gap: 4 }}
          >
            <Download size={14} color={colors.accent} />
            <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '500' }}>{a.saved > 0 ? 'Finish' : 'Save'}</Text>
          </Pressable>
        )}
      </View>
      {a.running ? (
        <View accessibilityRole="progressbar" accessibilityLabel="Audio download progress" accessibilityValue={{ min: 0, max: a.total, now: a.done }} style={{ height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: colors.surfaceHigh }}>
          <View style={{ height: '100%', width: `${(a.done / a.total) * 100}%`, backgroundColor: colors.accent }} />
        </View>
      ) : null}
      {a.error ? (
        <Txt variant="tiny" style={{ color: colors.danger }} accessibilityRole="alert">
          {a.error}
        </Txt>
      ) : null}
    </View>
  );
}

interface ControlsProps {
  player: AudioPlayerApi;
  chapter: number;
  /** Start playing through the owner (so it can fall back to text-to-speech if the recording fails). */
  onPlay: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  /** Hide the "Play through the chapter" switch where playing through is the whole point. */
  hideAutoNext?: boolean;
}

/** Reusable chanting player: transport, progress, speed, repeat, play-through and offline download. */
export function AudioControls({ player, chapter, onPlay, onPrev, onNext, hideAutoNext }: ControlsProps) {
  const { colors } = useTheme();
  const { status, rate, repeat, autoNext, offlineCopy } = player;
  const loading = status === 'loading';
  const playing = status === 'playing';
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <IconButton icon={SkipBack} label="Previous shloka" disabled={!onPrev} onPress={onPrev} />
          <IconButton icon={RotateCcw} label="Restart" disabled={status === 'idle'} onPress={player.restart} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={loading ? 'Loading audio' : playing ? 'Pause' : 'Play'}
            accessibilityState={{ busy: loading }}
            onPress={() => (status === 'idle' || status === 'error' ? onPlay() : player.toggle())}
            style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent, opacity: pressed ? 0.85 : 1 })}
          >
            {loading ? <ActivityIndicator color={colors.onAccent} /> : playing ? <Pause size={22} color={colors.onAccent} fill={colors.onAccent} /> : <Play size={22} color={colors.onAccent} fill={colors.onAccent} />}
          </Pressable>
          <IconButton icon={SkipForward} label="Next shloka" disabled={!onNext} onPress={onNext} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          {OFFLINE_DOWNLOADS && offlineCopy ? <CheckCircle2 size={16} color={colors.accent} accessibilityLabel="Saved offline" /> : null}
          <IconButton icon={repeat === 'one' ? Repeat1 : Repeat} label={repeat === 'one' ? 'Repeat this shloka: on' : 'Repeat this shloka: off'} active={repeat === 'one'} onPress={() => player.setRepeat(repeat === 'one' ? 'off' : 'one')} />
        </View>
      </View>

      <SeekBar player={player} />

      <View accessibilityRole="radiogroup" accessibilityLabel="Playback speed" style={{ flexDirection: 'row', borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, padding: 4 }}>
        {PLAYER_RATES.map((r) => (
          <Pressable
            key={r}
            accessibilityRole="radio"
            accessibilityLabel={`Speed ${rateLabel(r)}`}
            accessibilityState={{ checked: r === rate }}
            onPress={() => player.setRate(r)}
            style={{ flex: 1, minHeight: 44, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: r === rate ? colors.segActive : 'transparent' }}
          >
            <Text style={{ fontSize: 12, fontWeight: '500', color: r === rate ? colors.text : colors.textSecondary }}>{rateLabel(r)}</Text>
          </Pressable>
        ))}
      </View>

      {!hideAutoNext ? <Toggle checked={autoNext} onChange={player.setAutoNext} label="Play through the chapter" description="Continue with the next shloka automatically." /> : null}
      {OFFLINE_DOWNLOADS ? <ChapterAudioDownload chapter={chapter} /> : null}

      {player.error ? (
        <Txt variant="small" style={{ color: colors.danger }} accessibilityRole="alert">
          {player.error}
        </Txt>
      ) : null}
    </View>
  );
}

/** One-line chanting player for the Daily Shloka card: play / pause plus a seekable progress bar. */
export function CompactAudioPlayer({ player, failed, onPlay }: { player: AudioPlayerApi; failed: boolean; onPlay: () => void }) {
  const { colors } = useTheme();
  const loading = player.status === 'loading';
  const playing = player.status === 'playing';
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={loading ? 'Loading audio' : playing ? 'Pause chanting' : 'Play chanting'}
          accessibilityState={{ busy: loading }}
          onPress={() => (player.status === 'idle' || player.status === 'error' ? onPlay() : player.toggle())}
          style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent, opacity: pressed ? 0.85 : 1 })}
        >
          {loading ? <ActivityIndicator size="small" color={colors.onAccent} /> : playing ? <Pause size={18} color={colors.onAccent} fill={colors.onAccent} /> : <Play size={18} color={colors.onAccent} fill={colors.onAccent} />}
        </Pressable>
        <View style={{ flex: 1 }}>
          <SeekBar player={player} />
        </View>
      </View>
      {failed || player.error ? (
        <Txt variant="tiny" style={{ color: colors.danger }} accessibilityRole="alert">
          {player.error ?? 'The chanting is not available right now. Connect to the internet or save this chapter’s audio for offline use.'}
        </Txt>
      ) : null}
    </View>
  );
}

/** Offline chanting audio for every chapter, with total space used and a way to clear it. */
export function AudioLibrarySection({ chapterNames }: { chapterNames: Record<number, string> }) {
  const [version, setVersion] = useState(0); // bumped only by "Delete all", to reset every row
  const [tick, setTick] = useState(0); // bumped by any change, to re-read the space used
  const [usage, setUsage] = useState<AudioUsage>({ files: 0, bytes: 0 });
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    let live = true;
    void audioStore.usage().then((u) => live && setUsage(u));
    return () => {
      live = false;
    };
  }, [version, tick]);

  return (
    <View style={{ gap: 8 }}>
      <Card style={{ gap: 8 }}>
        <Txt variant="heading" accessibilityRole="header">
          Chanting audio
        </Txt>
        <Txt variant="muted">
          Save the Sanskrit chanting of a chapter so it plays without internet. {usage.files > 0 ? `${usage.files} recordings use about ${formatBytes(usage.bytes)}.` : 'Nothing is saved yet.'}
        </Txt>
        <View style={{ flexDirection: 'row' }}>
          <Button variant="secondary" icon={Trash2} disabled={usage.files === 0} onPress={() => setConfirm(true)}>
            Delete all audio
          </Button>
        </View>
      </Card>
      {CHAPTER_VERSE_COUNTS.map((_, i) => (
        <Card key={`${version}-${i}`} style={{ gap: 4, padding: 12 }}>
          <Txt variant="body" bold numberOfLines={1}>
            {i + 1}. {chapterNames[i + 1] ?? `Chapter ${i + 1}`}
          </Txt>
          <ChapterAudioDownload chapter={i + 1} onChanged={() => setTick((n) => n + 1)} />
        </Card>
      ))}
      <ConfirmDialog
        open={confirm}
        title="Delete all chanting audio?"
        message="The saved recordings are removed from this device. They can be downloaded again at any time."
        confirmLabel="Delete all"
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          void audioStore.clear().then(() => setVersion((v) => v + 1));
        }}
      />
    </View>
  );
}
