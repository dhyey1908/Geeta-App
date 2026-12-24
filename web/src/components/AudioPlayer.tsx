import { useEffect, useState } from 'react'
import { CheckCircle2, Download, Loader2, Pause, Play, Repeat, Repeat1, RotateCcw, SkipBack, SkipForward, Trash2 } from 'lucide-react'
import { CHAPTER_VERSE_COUNTS } from '@shared/constants.ts'
import type { AudioUsage } from '@shared/audioCache.ts'
import { PLAYER_RATES, formatBytes, formatClock, progressRatio, rateLabel } from '@shared/player.ts'
import type { AudioPlayerApi } from '../hooks/useAudioPlayer.ts'
import { useChapterAudio } from '../hooks/useChapterAudio.ts'
import { audioStore, offlineAudioSupported } from '../lib/audioLibrary.ts'
import { Button, Card, ConfirmDialog, IconButton, Toggle, cx } from './ui.tsx'

/** Seekable progress bar with elapsed and total time. */
export function AudioProgress({ player }: { player: AudioPlayerApi }) {
  const { position, duration, seek } = player
  const ready = duration > 0
  return (
    <div className="flex items-center gap-2">
      <span className="w-9 text-right text-[11px] tabular-nums text-muted">{formatClock(position)}</span>
      <input
        type="range"
        aria-label="Audio position"
        aria-valuetext={`${formatClock(position)} of ${formatClock(duration)}`}
        min={0}
        max={ready ? Math.floor(duration * 10) / 10 : 1}
        step={0.1}
        value={ready ? Math.min(position, duration) : 0}
        disabled={!ready}
        onChange={(e) => seek(Number(e.target.value))}
        style={{ ['--audio-fill' as string]: `${progressRatio(position, duration) * 100}%` }}
        className="audio-range h-1 min-w-0 flex-1 cursor-pointer appearance-none rounded-full disabled:cursor-default disabled:opacity-60"
      />
      <span className="w-9 text-[11px] tabular-nums text-muted">{formatClock(duration)}</span>
    </div>
  )
}

/** Download or remove the offline copy of one chapter's recordings. */
export function ChapterAudioDownload({ chapter, compact, onChanged }: { chapter: number; compact?: boolean; onChanged?: () => void }) {
  const a = useChapterAudio(chapter, onChanged)
  if (!offlineAudioSupported) return null
  const complete = a.saved >= a.total
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <span className={cx('text-xs', compact ? 'text-muted' : 'text-fg')}>
          {a.running ? `Saving audio… ${a.done}/${a.total}` : complete ? 'Chapter audio saved offline' : a.saved > 0 ? `${a.saved} of ${a.total} recordings saved offline` : 'Save this chapter’s audio for offline listening'}
        </span>
        {a.running ? (
          <button type="button" onClick={a.cancel} className="min-h-11 rounded-full px-3 text-xs font-medium text-accent hover:bg-surface-alt">
            Cancel
          </button>
        ) : complete ? (
          <button type="button" onClick={() => void a.remove()} className="inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-xs font-medium text-muted hover:bg-surface-alt">
            <Trash2 size={14} aria-hidden /> Remove
          </button>
        ) : (
          <button type="button" onClick={() => void a.download()} className="inline-flex min-h-11 items-center gap-1 rounded-full bg-surface-alt px-3 text-xs font-medium text-accent hover:bg-surface-high">
            <Download size={14} aria-hidden /> {a.saved > 0 ? 'Finish' : 'Save'}
          </button>
        )}
      </div>
      {a.running && (
        <div role="progressbar" aria-label="Audio download progress" aria-valuemin={0} aria-valuemax={a.total} aria-valuenow={a.done} className="h-1 overflow-hidden rounded-full bg-surface-high">
          <div className="h-full bg-accent transition-[width]" style={{ width: `${(a.done / a.total) * 100}%` }} />
        </div>
      )}
      {a.error && (
        <p role="alert" className="text-xs text-danger">
          {a.error}
        </p>
      )}
    </div>
  )
}

interface ControlsProps {
  player: AudioPlayerApi
  chapter: number
  /** Start playing through the owner (so it can fall back to text-to-speech if the recording fails). */
  onPlay: () => void
  onPrev?: () => void
  onNext?: () => void
  /** Hide the "Play through the chapter" switch where playing through is the whole point. */
  hideAutoNext?: boolean
}

/** Reusable chanting player: transport, progress, speed, repeat, play-through and offline download. */
export function AudioControls({ player, chapter, onPlay, onPrev, onNext, hideAutoNext }: ControlsProps) {
  const { status, rate, repeat, autoNext, offlineCopy } = player
  const loading = status === 'loading'
  const playing = status === 'playing'
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-1">
        <div className="flex items-center gap-1">
          <IconButton icon={SkipBack} label="Previous shloka" disabled={!onPrev} onClick={onPrev} />
          <IconButton icon={RotateCcw} label="Restart" disabled={status === 'idle'} onClick={player.restart} />
          <button
            type="button"
            aria-label={loading ? 'Loading audio' : playing ? 'Pause' : 'Play'}
            onClick={() => (status === 'idle' || status === 'error' ? onPlay() : player.toggle())}
            className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-accent text-on-accent transition-opacity hover:opacity-90"
          >
            {loading ? <Loader2 size={22} className="animate-spin" aria-hidden /> : playing ? <Pause size={22} fill="currentColor" aria-hidden /> : <Play size={22} fill="currentColor" aria-hidden />}
          </button>
          <IconButton icon={SkipForward} label="Next shloka" disabled={!onNext} onClick={onNext} />
        </div>
        <div className="flex items-center gap-1">
          {offlineCopy && (
            <span title="Saved offline" className="text-accent">
              <CheckCircle2 size={16} aria-label="Saved offline" />
            </span>
          )}
          <IconButton icon={repeat === 'one' ? Repeat1 : Repeat} label={repeat === 'one' ? 'Repeat this shloka: on' : 'Repeat this shloka: off'} active={repeat === 'one'} onClick={() => player.setRepeat(repeat === 'one' ? 'off' : 'one')} />
        </div>
      </div>

      <AudioProgress player={player} />

      <div role="radiogroup" aria-label="Playback speed" className="flex w-full rounded-full border border-line bg-surface-alt p-1">
        {PLAYER_RATES.map((r) => (
          <button
            key={r}
            type="button"
            role="radio"
            aria-checked={r === rate}
            onClick={() => player.setRate(r)}
            className={cx('min-h-11 flex-1 rounded-full px-2 text-xs font-medium tabular-nums transition-colors', r === rate ? 'bg-seg text-fg shadow-sm' : 'text-muted hover:text-fg')}
          >
            {rateLabel(r)}
          </button>
        ))}
      </div>

      {!hideAutoNext && <Toggle checked={autoNext} onChange={player.setAutoNext} label="Play through the chapter" description="Continue with the next shloka automatically." />}
      <ChapterAudioDownload chapter={chapter} compact />

      {player.error && (
        <p role="alert" className="text-sm text-danger">
          {player.error}
        </p>
      )}
    </div>
  )
}

/** One-line chanting player for the Daily Shloka card: play / pause plus a seekable progress bar. */
export function CompactAudioPlayer({ player, failed, onPlay }: { player: AudioPlayerApi; failed: boolean; onPlay: () => void }) {
  const loading = player.status === 'loading'
  const playing = player.status === 'playing'
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={loading ? 'Loading audio' : playing ? 'Pause chanting' : 'Play chanting'}
          onClick={() => (player.status === 'idle' || player.status === 'error' ? onPlay() : player.toggle())}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent transition-opacity hover:opacity-90"
        >
          {loading ? <Loader2 size={18} className="animate-spin" aria-hidden /> : playing ? <Pause size={18} fill="currentColor" aria-hidden /> : <Play size={18} fill="currentColor" aria-hidden />}
        </button>
        <div className="min-w-0 flex-1">
          <AudioProgress player={player} />
        </div>
      </div>
      {(failed || player.error) && (
        <p role="alert" className="text-xs text-danger">
          {player.error ?? 'The chanting is not available right now. Connect to the internet or save this chapter’s audio for offline use.'}
        </p>
      )}
    </div>
  )
}

/** Offline chanting audio for every chapter, with total space used and a way to clear it. */
export function AudioLibrarySection({ chapterNames }: { chapterNames: Record<number, string> }) {
  const [version, setVersion] = useState(0) // bumped only by "Delete all", to reset every row
  const [tick, setTick] = useState(0) // bumped by any change, to re-read the space used
  const [usage, setUsage] = useState<AudioUsage>({ files: 0, bytes: 0 })
  const [confirm, setConfirm] = useState(false)

  useEffect(() => {
    let live = true
    void audioStore.usage().then((u) => live && setUsage(u))
    return () => {
      live = false
    }
  }, [version, tick])

  if (!offlineAudioSupported) return null
  return (
    <section aria-labelledby="audio-offline-heading" className="space-y-2">
      <Card className="flex flex-col gap-2">
        <h2 id="audio-offline-heading" className="font-serif text-lg font-semibold">
          Chanting audio
        </h2>
        <p className="text-sm text-muted">
          Save the Sanskrit chanting of a chapter so it plays without internet. {usage.files > 0 ? `${usage.files} recordings use about ${formatBytes(usage.bytes)}.` : 'Nothing is saved yet.'}
        </p>
        <div>
          <Button variant="secondary" icon={Trash2} onClick={() => setConfirm(true)} disabled={usage.files === 0}>
            Delete all audio
          </Button>
        </div>
      </Card>
      <ul className="space-y-2">
        {CHAPTER_VERSE_COUNTS.map((_, i) => (
          <li key={`${version}-${i}`}>
            <Card className="flex flex-col gap-1 p-3">
              <p className="truncate text-sm font-semibold">
                {i + 1}. {chapterNames[i + 1] ?? `Chapter ${i + 1}`}
              </p>
              <ChapterAudioDownload chapter={i + 1} compact onChanged={() => setTick((n) => n + 1)} />
            </Card>
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={confirm}
        title="Delete all chanting audio?"
        message="The saved recordings are removed from this device. They can be downloaded again at any time."
        confirmLabel="Delete all"
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false)
          void audioStore.clear().then(() => setVersion((v) => v + 1))
        }}
      />
    </section>
  )
}
