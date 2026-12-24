import { useSyncExternalStore } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Loader2, Pause, Play, X } from 'lucide-react'
import { progressRatio } from '@shared/player.ts'
import { devanagariNumber } from '@shared/sanskrit.ts'
import { audioController } from '../lib/audioController.ts'
import { useChapters } from '../hooks/useContent.ts'

export function NowPlayingBar({ chapter, verse }: { chapter: number; verse: number }) {
  const pb = useSyncExternalStore(audioController.subscribe, audioController.getState)
  const { chapters } = useChapters()
  const name = chapters.find((c) => c.chapter_number === chapter)?.name
  const loading = pb.status === 'loading'
  const playing = pb.status === 'playing'
  const failed = pb.status === 'error'

  return (
    <section aria-label="Now playing" className="relative mx-2.5 mb-2 flex h-[60px] items-center gap-3 overflow-hidden rounded-[18px] bg-ink py-0 pl-2 pr-2 text-on-ink shadow-lg">
      <Link to={pb.chapterMode && pb.chapter === chapter ? `/listen/${chapter}` : `/player/${chapter}/${verse}`} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 leading-tight">
        <img src="/logo-small.png" alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-[10px] object-cover" aria-hidden />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold font-deva">
            श्लोक {devanagariNumber(chapter)}.{devanagariNumber(verse)}
            {name ? ` · ${name}` : ''}
          </span>
          <span className="block truncate text-xs text-on-hero-body">{failed ? 'Recording stopped' : 'Sanskrit recitation'}</span>
        </span>
      </Link>
      {!failed && (
        <button
          type="button"
          aria-label={loading ? 'Loading audio' : playing ? 'Pause' : 'Play'}
          onClick={() => (playing || loading ? audioController.pause() : audioController.resume())}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold text-on-gold"
        >
          {loading ? <Loader2 size={18} className="animate-spin" aria-hidden /> : playing ? <Pause size={16} fill="currentColor" aria-hidden /> : <Play size={16} fill="currentColor" aria-hidden />}
        </button>
      )}
      <button type="button" aria-label="Stop and close player" onClick={() => audioController.stop()} className="inline-flex h-11 w-9 shrink-0 items-center justify-center rounded-full text-on-hero-body hover:bg-white/10">
        <X size={18} aria-hidden />
      </button>
      <div className="absolute inset-x-0 bottom-0 h-0.5 bg-white/10" aria-hidden>
        <div className="h-full bg-gold transition-[width]" style={{ width: `${progressRatio(pb.position, pb.duration) * 100}%` }} />
      </div>
    </section>
  )
}

/**
 * A small bar for the chanting that keeps playing while the reader moves around the app. It is hidden on
 * the screen that already shows the full player for the same shloka (or the whole adhyay).
 */
export function MiniPlayer() {
  const pb = useSyncExternalStore(audioController.subscribe, audioController.getState)
  const { pathname } = useLocation()
  if (pb.chapter === null || pb.verse === null || pb.status === 'idle') return null
  // Verse and player screens have their own controls.
  if (/^\/(verse|player|welcome)\//.test(pathname)) return null
  if (pb.chapterMode && pathname === `/listen/${pb.chapter}`) return null
  return <NowPlayingBar chapter={pb.chapter} verse={pb.verse} />
}

/** On a verse screen: the controls of a different shloka that is still playing, so it can be paused from here. */
export function OtherVerseMiniPlayer({ chapter, verse }: { chapter: number; verse: number }) {
  const pb = useSyncExternalStore(audioController.subscribe, audioController.getState)
  if (pb.chapter === null || pb.verse === null || pb.status === 'idle') return null
  if (pb.chapter === chapter && pb.verse === verse) return null
  return <NowPlayingBar chapter={pb.chapter} verse={pb.verse} />
}
