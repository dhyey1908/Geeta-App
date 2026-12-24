import { Link } from 'react-router-dom'
import { Download, Loader2, Pause, Play, Square } from 'lucide-react'
import { PLAYER_RATES, formatClock, progressRatio, rateLabel } from '@shared/player.ts'
import { RECITATION_FALLBACK_NOTE, RECITATION_NOT_SAVED_NOTE } from '@shared/audio.ts'
import type { VerseAudio } from '../hooks/useVerseAudio.ts'

/** Shown under the shloka when the chanting cannot play: says why, offers Try again, and points to saving the chapter. */
export function AudioFailureCard({ audio }: { audio: VerseAudio }) {
  const { recordingFailed, fallback } = audio
  if (!recordingFailed || !fallback) return null
  const offline = fallback === 'offline'
  return (
    <section role="alert" className="flex flex-col gap-2.5 rounded-[18px] border-2 border-danger bg-surface p-4">
      <h2 className="text-lg font-bold text-danger">{offline ? 'This audio is not saved on your phone' : 'The recording could not be loaded'}</h2>
      <p className="text-[15px] leading-normal">
        {offline ? 'Connect to the internet and try again. Next time, save the chapter so it plays offline.' : 'Check your connection and try again. If it keeps failing, the recording may be unavailable for now.'}
      </p>
      <button type="button" onClick={() => void audio.startRecording()} className="flex min-h-[52px] items-center justify-center rounded-full bg-accent px-5 text-base font-bold text-on-accent">
        Try again
      </button>
      {offline && (
        <Link to="/offline" className="box-border flex min-h-[52px] items-center justify-center gap-2 rounded-full border-[1.5px] border-accent px-5 text-base font-bold text-accent">
          <Download size={18} aria-hidden /> Save chapter when online
        </Link>
      )}
    </section>
  )
}

/**
 * The dark player strip above the verse actions: play / pause, a seekable progress line with the time,
 * and the speed. When the recording cannot be played it turns into a message with a "Try again" button.
 */
export function PlayerDock({ audio }: { audio: VerseAudio }) {
  const { player, speaking, fallback, recordingFailed, notSaved } = audio
  const loading = player.status === 'loading'
  const playing = player.status === 'playing'
  const ratio = progressRatio(player.position, player.duration)

  // The failure message lives in the page body (see AudioFailureCard); the dock steps aside.
  if (recordingFailed && fallback) return null

  const cycleRate = () => {
    const i = PLAYER_RATES.findIndex((r) => r === player.rate)
    player.setRate(PLAYER_RATES[(i + 1) % PLAYER_RATES.length])
  }

  return (
    <div className="mx-2.5 mb-2 flex flex-col gap-1">
      {notSaved && <p className="px-2 text-xs text-muted">{RECITATION_NOT_SAVED_NOTE}</p>}
      {speaking && (
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-surface-alt px-3 py-1.5">
          <p className="text-xs text-muted">{fallback ? RECITATION_FALLBACK_NOTE[fallback] : 'Reading aloud with your device’s voice.'}</p>
          <button type="button" onClick={audio.stopSpeech} className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-bold text-accent">
            <Square size={14} aria-hidden /> Stop
          </button>
        </div>
      )}
      <div className="flex items-center gap-3 rounded-[24px] bg-ink p-2.5 text-on-ink shadow-[0_6px_18px_rgba(0,0,0,0.35)]">
        <button
          type="button"
          aria-label={loading ? 'Loading audio' : playing ? 'Pause chanting' : 'Play chanting'}
          onClick={audio.toggleChanting}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gold text-on-gold"
        >
          {loading ? <Loader2 size={20} className="animate-spin" aria-hidden /> : playing ? <Pause size={20} fill="currentColor" strokeWidth={0} aria-hidden /> : <Play size={20} fill="currentColor" strokeWidth={0} aria-hidden />}
        </button>
        <div className="min-w-0 flex-1">
          <div className="relative py-[11px]">
            <span aria-hidden className="block h-1 rounded-full bg-white/20">
              <span className="block h-1 rounded-full bg-gold" style={{ width: `${ratio * 100}%` }} />
            </span>
            <input
              type="range"
              min={0}
              max={Math.max(1, Math.floor(player.duration))}
              step={1}
              value={Math.min(Math.floor(player.position), Math.max(1, Math.floor(player.duration)))}
              disabled={player.duration <= 0}
              onChange={(e) => player.seek(Number(e.target.value))}
              aria-label="Seek"
              aria-valuetext={`${formatClock(player.position)} of ${formatClock(player.duration)}`}
              className="absolute -inset-y-1 inset-x-0 h-[calc(100%+8px)] w-full cursor-pointer opacity-0 disabled:cursor-default"
            />
          </div>
          <div className="-mt-1 flex items-center justify-between text-sm text-on-hero-body">
            <span aria-hidden>{formatClock(player.position)}</span>
            <Link to={`/player/${audio.chapter}/${audio.verse}`} className="flex min-h-11 items-center px-2 text-on-ink">
              Open player
            </Link>
            <span aria-hidden>{player.duration > 0 ? formatClock(player.duration) : '–:––'}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={cycleRate}
          aria-label={`Playback speed ${rateLabel(player.rate)}, tap to change`}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] border border-white/25 text-sm font-bold text-on-ink"
        >
          {rateLabel(player.rate)}
        </button>
      </div>
    </div>
  )
}
