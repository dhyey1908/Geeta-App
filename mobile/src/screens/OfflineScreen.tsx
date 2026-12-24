import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Check, CloudDownload, Trash2 } from 'lucide-react-native';
import { AUDIO_LIBRARY_APPROX_BYTES, CHAPTER_VERSE_COUNTS, TOTAL_VERSES } from '@shared/constants.ts';
import { chapterStatus } from '@shared/content.ts';
import { OFFLINE_LICENSE_NOTE } from '@shared/about.ts';
import { useChapters } from '../hooks/useContent.ts';
import { useAllChapterAudio } from '../hooks/useChapterAudio.ts';
import { useDownloads, useOnline } from '../hooks/useStore.ts';
import { HeroTone, useTheme } from '../theme/ThemeContext.tsx';
import { Text } from '../theme/Text.tsx';
import { FONT } from '../theme/fonts.ts';
import { formatBytes } from '../components/common.tsx';
import { ConfirmDialog, Screen, Txt } from '../components/ui.tsx';

/** Hero button: a gold fill, or a gold outline when `outline` is set (colours come from HeroTone). */
function HeroButton({ label, onPress, disabled, outline }: { label: string; onPress: () => void; disabled?: boolean; outline?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 20,
        marginTop: 4,
        backgroundColor: outline ? 'transparent' : colors.accent,
        borderWidth: outline ? 1.5 : 0,
        borderColor: colors.accent,
        opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
      })}
    >
      <Text style={{ color: outline ? colors.text : colors.onAccent, fontSize: 16, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

function DownloadsHero(props: {
  textDone: boolean;
  verses: number;
  bytes: number;
  audioChapters: number;
  audioDone: boolean;
  busy: boolean;
  cancelling: boolean;
  online: boolean;
  onStop: () => void;
  onDownloadText: () => void;
  onDownloadAudio: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ borderRadius: 24, backgroundColor: colors.surface, paddingHorizontal: 18, paddingVertical: 16, gap: 8 }}>
      <Text style={{ color: colors.accent, fontSize: 14, fontWeight: '700' }}>READ WITHOUT INTERNET</Text>
      <Text style={{ color: colors.text, fontSize: 22, fontWeight: '700' }}>{props.textDone ? 'All 700 verses saved' : `${props.verses} of ${TOTAL_VERSES} verses saved`}</Text>
      <Text style={{ color: colors.textSecondary, fontSize: 14 }}>
        Text {formatBytes(props.bytes)} · Audio {props.audioChapters} of {CHAPTER_VERSE_COUNTS.length} chapters
      </Text>
      {props.busy ? (
        <HeroButton outline label={props.cancelling ? 'Stopping…' : 'Stop downloading'} disabled={props.cancelling} onPress={props.onStop} />
      ) : (
        <>
          {!props.textDone ? <HeroButton label="Download all text" disabled={!props.online} onPress={props.onDownloadText} /> : null}
          <HeroButton
            outline={!props.textDone}
            label={props.audioDone ? 'All audio saved' : `Download all audio · about ${Math.round(AUDIO_LIBRARY_APPROX_BYTES / 1_000_000)} MB`}
            disabled={props.audioDone || !props.online}
            onPress={props.onDownloadAudio}
          />
        </>
      )}
      {!props.online ? <Text style={{ color: colors.textSecondary, fontSize: 14 }}>You are offline. Connect to the internet to download.</Text> : null}
    </View>
  );
}

export default function OfflineScreen() {
  const { colors } = useTheme();
  const { chapters } = useChapters();
  const { state, manager } = useDownloads();
  const audio = useAllChapterAudio();
  const online = useOnline();
  const [confirmAll, setConfirmAll] = useState(false);
  const [deleting, setDeleting] = useState<number | null>(null);

  const textDone = state.usage.verses >= TOTAL_VERSES;
  const audioChapters = audio.saved.filter((n, i) => n >= CHAPTER_VERSE_COUNTS[i]).length;
  const audioDone = audioChapters === CHAPTER_VERSE_COUNTS.length;
  const anything = state.usage.verses > 0 || audio.saved.some((n) => n > 0);
  const busy = state.running || audio.active !== null;
  const error = state.error ?? audio.error;

  return (
    <Screen style={{ gap: 8 }}>
      <HeroTone>
        <DownloadsHero
          textDone={textDone}
          verses={state.usage.verses}
          bytes={state.usage.bytes}
          audioChapters={audioChapters}
          audioDone={audioDone}
          busy={busy}
          cancelling={state.cancelling}
          online={online}
          onStop={() => (state.running ? manager.cancel() : audio.cancel())}
          onDownloadText={() => void manager.downloadAll()}
          onDownloadAudio={() => void audio.downloadAll()}
        />
      </HeroTone>
      {error ? (
        <View accessibilityRole="alert" style={{ backgroundColor: colors.accentSoft, borderRadius: 12, padding: 12 }}>
          <Txt variant="small" style={{ color: colors.danger }}>
            {error}
          </Txt>
        </View>
      ) : null}

      <View style={{ gap: 8 }} accessibilityLabel="Chapters">
        {CHAPTER_VERSE_COUNTS.map((total, i) => {
          const n = i + 1;
          const textHave = state.available[n] ?? 0;
          const text = chapterStatus(textHave, total);
          const audioHave = audio.saved[i];
          const audioComplete = audioHave >= total;
          const audioActive = audio.active?.chapter === n;
          const textActive = state.running && state.chapter === n;
          const name = chapters.find((c) => c.chapter_number === n)?.name ?? `Chapter ${n}`;
          const status = audioActive
            ? 'Downloading audio'
            : textActive
              ? 'Downloading text'
              : audioComplete
                ? `Audio saved · ${total} verses`
                : text === 'complete'
                  ? `Text saved · ${total} verses`
                  : text === 'partial'
                    ? `Text partly saved · ${textHave} of ${total} verses`
                    : 'Not downloaded';
          const pct = audioActive && audio.active ? Math.round((audio.active.done / audio.active.total) * 100) : null;
          return (
            <View key={n} style={{ minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingVertical: 6, paddingLeft: 16, paddingRight: 10 }}>
              <Text style={{ width: 22, color: colors.accent, fontWeight: '700' }}>{n}</Text>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={{ color: colors.text, fontSize: 16, lineHeight: 24, fontWeight: '600', fontFamily: FONT.sanskrit }}>
                  {name}
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{status}</Text>
              </View>
              {pct !== null ? (
                <Text style={{ width: 44, textAlign: 'center', color: colors.accent, fontSize: 13, fontWeight: '700' }}>{pct}%</Text>
              ) : audioComplete ? (
                <View accessibilityLabel="Audio saved" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <Check size={22} strokeWidth={2.4} color={colors.success} />
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Download audio for chapter ${n}`}
                  disabled={busy || !online}
                  onPress={() => void audio.downloadChapter(n)}
                  style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', opacity: busy || !online ? 0.4 : 1 }}
                >
                  {textActive ? <ActivityIndicator size="small" color={colors.accent} /> : <CloudDownload size={20} color={colors.accent} />}
                </Pressable>
              )}
              {textHave > 0 || audioHave > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Delete chapter ${n} from this phone`}
                  disabled={busy}
                  onPress={() => setDeleting(n)}
                  style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: busy ? 0.4 : 1 }}
                >
                  <Trash2 size={18} color={colors.textSecondary} />
                </Pressable>
              ) : null}
            </View>
          );
        })}
      </View>

      <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy || !anything }} disabled={busy || !anything} onPress={() => setConfirmAll(true)} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: busy || !anything ? 0.4 : 1 }}>
        <Text style={{ color: colors.danger, fontSize: 15, fontWeight: '700' }}>Delete all downloads</Text>
      </Pressable>
      <Txt variant="tiny" style={{ paddingHorizontal: 4 }}>
        {OFFLINE_LICENSE_NOTE} Verses you simply read are also saved automatically. The Gujarati meaning is made on the phone through the internet, so it needs a connection the first time you open a verse; after that it stays saved.
      </Txt>

      <ConfirmDialog
        open={confirmAll}
        title="Delete all downloads?"
        message="Saved verses and chanting recordings will be removed from this phone. Your bookmarks, notes and progress are not affected."
        confirmLabel="Delete all"
        onCancel={() => setConfirmAll(false)}
        onConfirm={() => {
          setConfirmAll(false);
          void manager.clearAll();
          void audio.removeAll();
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        title={`Delete chapter ${deleting ?? ''} from this phone?`}
        message="You can download it again later."
        confirmLabel="Delete"
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          const n = deleting;
          setDeleting(null);
          if (n) {
            void manager.deleteChapter(n);
            void audio.removeChapter(n);
          }
        }}
      />
    </Screen>
  );
}
