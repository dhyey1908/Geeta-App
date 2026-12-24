import { useState } from 'react';
import { View } from 'react-native';
import { CheckCircle2, CloudDownload, HardDrive, Trash2, XCircle } from 'lucide-react-native';
import { CHAPTER_VERSE_COUNTS, TOTAL_VERSES } from '@shared/constants.ts';
import { chapterStatus } from '@shared/content.ts';
import { OFFLINE_LICENSE_NOTE } from '@shared/about.ts';
import { useChapters } from '../hooks/useContent.ts';
import { useDownloads, useOnline } from '../hooks/useStore.ts';
import { useTheme } from '../theme/ThemeContext.tsx';
import { formatBytes } from '../components/common.tsx';
import { AudioLibrarySection } from '../components/AudioPlayer.tsx';
import { Button, Card, ConfirmDialog, IconButton, PageHeader, ProgressBar, Screen, Txt } from '../components/ui.tsx';

export default function OfflineScreen() {
  const { colors } = useTheme();
  const { chapters } = useChapters();
  const { state, manager } = useDownloads();
  const online = useOnline();
  const [confirmClear, setConfirmClear] = useState(false);
  const [deleting, setDeleting] = useState<number | null>(null);

  const complete = CHAPTER_VERSE_COUNTS.filter((n, i) => (state.available[i + 1] ?? 0) >= n).length;
  const allDone = state.usage.verses >= TOTAL_VERSES;

  return (
    <Screen>
      <PageHeader title="Offline content" subtitle="Download chapters to read Sanskrit, translations and commentaries without internet." />

      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <HardDrive size={22} color={colors.accent} />
          <View style={{ flex: 1 }}>
            <Txt variant="body" style={{ fontWeight: '600' }}>
              {state.usage.verses} of {TOTAL_VERSES} verses saved · {complete} of 18 chapters complete
            </Txt>
            <Txt variant="tiny">Using about {formatBytes(state.usage.bytes)}</Txt>
          </View>
        </View>
        <ProgressBar value={state.usage.verses / TOTAL_VERSES} label="Total offline content" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {state.running ? (
            <Button variant="secondary" icon={XCircle} onPress={() => manager.cancel()} disabled={state.cancelling}>
              {state.cancelling ? 'Stopping…' : 'Cancel download'}
            </Button>
          ) : (
            <Button icon={CloudDownload} onPress={() => void manager.downloadAll()} disabled={allDone || !online}>
              {allDone ? 'All chapters downloaded' : 'Download all chapters'}
            </Button>
          )}
          <Button variant="secondary" icon={Trash2} onPress={() => setConfirmClear(true)} disabled={state.running || state.usage.verses === 0}>
            Delete all
          </Button>
        </View>
        {!online ? <Txt variant="muted">You are offline. Connect to the internet to download chapters.</Txt> : null}
        {state.error ? (
          <View accessibilityRole="alert" style={{ backgroundColor: colors.accentSoft, borderRadius: 12, padding: 12 }}>
            <Txt variant="small" style={{ color: colors.danger }}>
              {state.error}
            </Txt>
          </View>
        ) : null}
      </Card>

      <View style={{ gap: 8 }}>
        {CHAPTER_VERSE_COUNTS.map((total, i) => {
          const n = i + 1;
          const have = state.available[n] ?? 0;
          const status = chapterStatus(have, total);
          const live = state.progress[n];
          const active = state.running && state.chapter === n;
          const shown = active && live ? live.done : have;
          const name = chapters.find((c) => c.chapter_number === n);
          return (
            <Card key={n} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 }}>
              <View style={{ flex: 1, gap: 4 }}>
                <Txt variant="small" numberOfLines={1} style={{ fontWeight: '600' }}>
                  {n}. {name ? `${name.name} · ${name.translation}` : `Chapter ${n}`}
                </Txt>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <ProgressBar value={shown / total} label={`Chapter ${n} offline progress`} />
                  <Txt variant="tiny">
                    {shown}/{total}
                  </Txt>
                </View>
                {status === 'complete' ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <CheckCircle2 size={12} color={colors.success} />
                    <Txt variant="tiny" style={{ color: colors.success }}>
                      Available offline
                    </Txt>
                  </View>
                ) : (
                  <Txt variant="tiny">{status === 'partial' ? 'Partially saved' : 'Not downloaded'}</Txt>
                )}
              </View>
              {status !== 'complete' ? (
                <IconButton icon={CloudDownload} label={`${status === 'partial' ? 'Resume' : 'Download'} chapter ${n}`} disabled={state.running || !online} onPress={() => void manager.downloadChapter(n)} />
              ) : null}
              {have > 0 ? <IconButton icon={Trash2} label={`Delete chapter ${n} from this device`} disabled={state.running} onPress={() => setDeleting(n)} /> : null}
            </Card>
          );
        })}
      </View>

      <AudioLibrarySection chapterNames={Object.fromEntries(chapters.map((c) => [c.chapter_number, c.name]))} />

      <Txt variant="tiny">{OFFLINE_LICENSE_NOTE} Verses you simply read are also saved automatically.</Txt>

      <ConfirmDialog
        open={confirmClear}
        title="Delete all offline content?"
        message="Downloaded and cached verses will be removed from this device. Your bookmarks, notes and progress are not affected."
        confirmLabel="Delete all"
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          setConfirmClear(false);
          void manager.clearAll();
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        title={`Delete chapter ${deleting ?? ''} from this device?`}
        message="You can download it again later."
        confirmLabel="Delete"
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          const n = deleting;
          setDeleting(null);
          if (n) void manager.deleteChapter(n);
        }}
      />
    </Screen>
  );
}
