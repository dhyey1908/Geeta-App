import { useEffect, useState } from 'react'
import { Check, CloudDownload, Loader2, Trash2 } from 'lucide-react'
import { CHAPTER_VERSE_COUNTS, TOTAL_VERSES, AUDIO_LIBRARY_APPROX_BYTES } from '@shared/constants.ts'
import { chapterStatus } from '@shared/content.ts'
import { OFFLINE_LICENSE_NOTE } from '@shared/about.ts'
import { useChapters } from '../hooks/useContent.ts'
import { useAllChapterAudio } from '../hooks/useChapterAudio.ts'
import { useDownloads, useOnline } from '../hooks/useStore.ts'
import { formatBytes } from '../components/common.tsx'
import { offlineAudioSupported } from '../lib/audioLibrary.ts'
import { BackHeader, ConfirmDialog, cx } from '../components/ui.tsx'

export default function OfflinePage() {
  const { chapters } = useChapters()
  const { state, manager } = useDownloads()
  const audio = useAllChapterAudio()
  const online = useOnline()
  const [confirmAll, setConfirmAll] = useState(false)
  const [deleting, setDeleting] = useState<number | null>(null)
  const [quota, setQuota] = useState<{ usage: number; quota: number } | null>(null)

  useEffect(() => {
    navigator.storage
      ?.estimate?.()
      .then((e) => e.usage != null && e.quota != null && setQuota({ usage: e.usage, quota: e.quota }))
      .catch(() => undefined)
  }, [state.usage.bytes, audio.saved])

  const textDone = state.usage.verses >= TOTAL_VERSES
  const audioChapters = audio.saved.filter((n, i) => n >= CHAPTER_VERSE_COUNTS[i]).length
  const audioDone = audioChapters === CHAPTER_VERSE_COUNTS.length
  const anything = state.usage.verses > 0 || audio.saved.some((n) => n > 0)
  const busy = state.running || audio.active !== null
  const gold = 'min-h-12 rounded-full px-5 text-base font-bold disabled:pointer-events-none disabled:opacity-50'

  return (
    <div className="flex flex-col gap-2">
      <BackHeader to="/settings" label="Back to settings" title="Downloads" />

      <section className="flex flex-col gap-2 rounded-[24px] bg-hero px-[18px] py-4 text-on-hero">
        <p className="text-sm font-bold text-gold-text">READ WITHOUT INTERNET</p>
        <h2 className="text-[22px] font-bold">{textDone ? 'All 700 verses saved' : `${state.usage.verses} of ${TOTAL_VERSES} verses saved`}</h2>
        <p className="text-sm text-on-hero-body">
          Text {formatBytes(state.usage.bytes)}
          {offlineAudioSupported ? ` · Audio ${audioChapters} of ${CHAPTER_VERSE_COUNTS.length} chapters` : ''}
        </p>
        {busy ? (
          <button
            type="button"
            onClick={() => (state.running ? manager.cancel() : audio.cancel())}
            disabled={state.cancelling}
            className={cx(gold, 'mt-1 border-[1.5px] border-gold-text text-on-hero')}
          >
            {state.cancelling ? 'Stopping…' : 'Stop downloading'}
          </button>
        ) : (
          <>
            {!textDone && (
              <button type="button" onClick={() => void manager.downloadAll()} disabled={!online} className={cx(gold, 'mt-1 bg-gold text-on-gold')}>
                Download all text
              </button>
            )}
            {offlineAudioSupported && (
              <button
                type="button"
                onClick={() => void audio.downloadAll()}
                disabled={audioDone || !online}
                className={cx(gold, textDone ? 'mt-1 bg-gold text-on-gold' : 'border-[1.5px] border-gold-text text-on-hero')}
              >
                {audioDone ? 'All audio saved' : `Download all audio · about ${Math.round(AUDIO_LIBRARY_APPROX_BYTES / 1_000_000)} MB`}
              </button>
            )}
          </>
        )}
        {!online && <p className="text-sm text-on-hero-body">You are offline. Connect to the internet to download.</p>}
      </section>
      {(state.error || audio.error) && (
        <p role="alert" className="rounded-xl bg-accent-soft p-3 text-sm text-danger">
          {state.error ?? audio.error}
        </p>
      )}

      <ul className="flex flex-col gap-2" aria-label="Chapters">
        {CHAPTER_VERSE_COUNTS.map((total, i) => {
          const n = i + 1
          const textHave = state.available[n] ?? 0
          const text = chapterStatus(textHave, total)
          const audioHave = audio.saved[i]
          const audioComplete = audioHave >= total
          const audioActive = audio.active?.chapter === n
          const textActive = state.running && state.chapter === n
          const name = chapters.find((c) => c.chapter_number === n)?.name ?? `Chapter ${n}`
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
                    : 'Not downloaded'
          const pct = audioActive && audio.active ? Math.round((audio.active.done / audio.active.total) * 100) : null
          return (
            <li key={n} className="flex min-h-[66px] items-center gap-3 rounded-[18px] border border-line bg-surface py-1.5 pl-4 pr-2.5">
              <span className="w-[22px] font-bold text-accent">{n}</span>
              <span className="min-w-0 flex-1 leading-snug">
                <span className="block truncate font-deva text-base font-semibold" lang="sa">
                  {name}
                </span>
                <span className="block text-[13px] text-muted">{status}</span>
              </span>
              {pct !== null ? (
                <span className="w-11 text-center text-[13px] font-bold text-accent">{pct}%</span>
              ) : audioComplete ? (
                <span role="img" aria-label="Audio saved" className="flex h-11 w-11 items-center justify-center text-success">
                  <Check size={22} strokeWidth={2.4} aria-hidden />
                </span>
              ) : offlineAudioSupported ? (
                <button
                  type="button"
                  aria-label={`Download audio for chapter ${n}`}
                  disabled={busy || !online}
                  onClick={() => void audio.downloadChapter(n)}
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-accent disabled:opacity-40"
                >
                  {textActive ? <Loader2 size={20} className="animate-spin" aria-hidden /> : <CloudDownload size={20} aria-hidden />}
                </button>
              ) : null}
              {(textHave > 0 || audioHave > 0) && (
                <button type="button" aria-label={`Delete chapter ${n} from this phone`} disabled={busy} onClick={() => setDeleting(n)} className="flex h-11 w-11 items-center justify-center text-muted disabled:opacity-40">
                  <Trash2 size={18} aria-hidden />
                </button>
              )}
            </li>
          )
        })}
      </ul>

      <button type="button" onClick={() => setConfirmAll(true)} disabled={busy || !anything} className="min-h-12 text-[15px] font-bold text-danger disabled:opacity-40">
        Delete all downloads
      </button>
      <p className="px-1 text-xs text-muted">
        {quota ? `Storage used: ${formatBytes(quota.usage)} of ${formatBytes(quota.quota)}. ` : ''}
        {OFFLINE_LICENSE_NOTE} Verses you simply read are also saved automatically. The Gujarati meaning is made on the phone through the internet, so it needs a connection the first time you open a verse; after that it stays saved.
      </p>

      <ConfirmDialog
        open={confirmAll}
        title="Delete all downloads?"
        message="Saved verses and chanting recordings will be removed from this phone. Your bookmarks, notes and progress are not affected."
        confirmLabel="Delete all"
        onCancel={() => setConfirmAll(false)}
        onConfirm={() => {
          setConfirmAll(false)
          void manager.clearAll()
          void audio.removeAll()
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        title={`Delete chapter ${deleting ?? ''} from this phone?`}
        message="You can download it again later."
        confirmLabel="Delete"
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          const n = deleting
          setDeleting(null)
          if (n) {
            void manager.deleteChapter(n)
            void audio.removeChapter(n)
          }
        }}
      />
    </div>
  )
}
