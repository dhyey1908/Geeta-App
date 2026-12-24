import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, CloudDownload, HardDrive, Loader2, Trash2, XCircle } from 'lucide-react'
import { CHAPTER_VERSE_COUNTS, TOTAL_VERSES } from '@shared/constants.ts'
import { chapterStatus } from '@shared/content.ts'
import { OFFLINE_LICENSE_NOTE } from '@shared/about.ts'
import { useChapters } from '../hooks/useContent.ts'
import { useDownloads, useOnline } from '../hooks/useStore.ts'
import { formatBytes } from '../components/common.tsx'
import { AudioLibrarySection } from '../components/AudioPlayer.tsx'
import { Button, Card, ConfirmDialog, IconButton, PageHeader, ProgressBar } from '../components/ui.tsx'

export default function OfflinePage() {
  const { chapters } = useChapters()
  const { state, manager } = useDownloads()
  const online = useOnline()
  const [confirmClear, setConfirmClear] = useState(false)
  const [deleting, setDeleting] = useState<number | null>(null)
  const [quota, setQuota] = useState<{ usage: number; quota: number } | null>(null)

  useEffect(() => {
    navigator.storage
      ?.estimate?.()
      .then((e) => e.usage != null && e.quota != null && setQuota({ usage: e.usage, quota: e.quota }))
      .catch(() => undefined)
  }, [state.usage.bytes])

  const complete = CHAPTER_VERSE_COUNTS.filter((n, i) => (state.available[i + 1] ?? 0) >= n).length
  const allDone = state.usage.verses >= TOTAL_VERSES

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link to="/settings" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent">
        <ArrowLeft size={16} aria-hidden /> Settings
      </Link>
      <PageHeader title="Offline content" subtitle="Download chapters to read Sanskrit, translations and commentaries without internet." />

      <Card className="space-y-3">
        <div className="flex items-center gap-3">
          <HardDrive size={22} className="text-accent" aria-hidden />
          <div>
            <p className="font-semibold">
              {state.usage.verses} of {TOTAL_VERSES} verses saved · {complete} of 18 chapters complete
            </p>
            <p className="text-xs text-muted">
              Using about {formatBytes(state.usage.bytes)}
              {quota ? ` · browser storage ${formatBytes(quota.usage)} of ${formatBytes(quota.quota)}` : ''}
            </p>
          </div>
        </div>
        <ProgressBar value={state.usage.verses / TOTAL_VERSES} label="Total offline content" />
        <div className="flex flex-wrap gap-2">
          {state.running ? (
            <Button variant="secondary" icon={XCircle} onClick={() => manager.cancel()} disabled={state.cancelling}>
              {state.cancelling ? 'Stopping…' : 'Cancel download'}
            </Button>
          ) : (
            <Button icon={CloudDownload} onClick={() => void manager.downloadAll()} disabled={allDone || !online}>
              {allDone ? 'All chapters downloaded' : 'Download all chapters'}
            </Button>
          )}
          <Button variant="secondary" icon={Trash2} onClick={() => setConfirmClear(true)} disabled={state.running || state.usage.verses === 0}>
            Delete all
          </Button>
        </div>
        {!online && <p className="text-sm text-muted">You are offline. Connect to the internet to download chapters.</p>}
        {state.error && (
          <p role="alert" className="rounded-xl bg-accent-soft p-3 text-sm text-danger">
            {state.error}
          </p>
        )}
      </Card>

      <ul className="space-y-2">
        {CHAPTER_VERSE_COUNTS.map((total, i) => {
          const n = i + 1
          const have = state.available[n] ?? 0
          const status = chapterStatus(have, total)
          const live = state.progress[n]
          const active = state.running && state.chapter === n
          const name = chapters.find((c) => c.chapter_number === n)
          return (
            <li key={n}>
              <Card className="flex items-center gap-3 p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {n}. {name ? `${name.name} · ${name.translation}` : `Chapter ${n}`}
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <ProgressBar className="flex-1" value={(active && live ? live.done : have) / total} label={`Chapter ${n} offline progress`} />
                    <span className="text-xs tabular-nums text-muted">
                      {active && live ? live.done : have}/{total}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted">
                    {status === 'complete' ? (
                      <span className="inline-flex items-center gap-1 text-success">
                        <CheckCircle2 size={12} aria-hidden /> Available offline
                      </span>
                    ) : status === 'partial' ? (
                      'Partially saved'
                    ) : (
                      'Not downloaded'
                    )}
                  </p>
                </div>
                {status !== 'complete' && (
                  <IconButton
                    icon={active ? Loader2 : CloudDownload}
                    label={`${status === 'partial' ? 'Resume' : 'Download'} chapter ${n}`}
                    disabled={state.running || !online}
                    onClick={() => void manager.downloadChapter(n)}
                  />
                )}
                {have > 0 && <IconButton icon={Trash2} label={`Delete chapter ${n} from this device`} disabled={state.running} onClick={() => setDeleting(n)} />}
              </Card>
            </li>
          )
        })}
      </ul>

      <AudioLibrarySection chapterNames={Object.fromEntries(chapters.map((c) => [c.chapter_number, c.name]))} />

      <p className="text-xs text-muted">{OFFLINE_LICENSE_NOTE} Verses you simply read are also saved automatically.</p>

      <ConfirmDialog
        open={confirmClear}
        title="Delete all offline content?"
        message="Downloaded and cached verses will be removed from this device. Your bookmarks, notes and progress are not affected."
        confirmLabel="Delete all"
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          setConfirmClear(false)
          void manager.clearAll()
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        title={`Delete chapter ${deleting ?? ''} from this device?`}
        message="You can download it again later."
        confirmLabel="Delete"
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          const n = deleting
          setDeleting(null)
          if (n) void manager.deleteChapter(n)
        }}
      />
    </div>
  )
}
