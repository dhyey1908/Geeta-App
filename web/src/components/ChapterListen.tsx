import { bindClosing } from '@shared/text.ts'
import { useEffect, useRef, useState } from 'react'
import { Headphones } from 'lucide-react'
import { consumeAutoplay, neighbourVerse, requestAutoplay } from '@shared/player.ts'
import type { VerseRef } from '@shared/player.ts'
import { devanagariNumber, shlokaLabel } from '@shared/sanskrit.ts'
import { useAudioPlayer } from '../hooks/useAudioPlayer.ts'
import { audioController } from '../lib/audioController.ts'
import { useVerse } from '../hooks/useContent.ts'
import { AudioControls } from './AudioPlayer.tsx'
import { Button, Card, Skeleton } from './ui.tsx'

interface Props {
  chapter: number
  total: number
  /** The shloka being heard (null until playback has started), so the verse list can highlight it. */
  onActiveVerse?: (verse: number | null) => void
}

/** Listen to a whole adhyay: every shloka is chanted in order, with the one being heard shown above. */
export function ChapterListen({ chapter, total, onActiveVerse }: Props) {
  // Coming back to the chapter while its recording is still going picks up where it is.
  const resumed = audioController.getState().chapter === chapter && audioController.getState().verse !== null && audioController.getState().status !== 'idle'
  const [current, setCurrent] = useState(() => (resumed ? (audioController.getState().verse as number) : 1))
  const [started, setStarted] = useState(resumed)
  const [failed, setFailed] = useState(false)
  const player = useAudioPlayer(chapter, current, (ref: VerseRef) => setCurrent(ref.verse), { alwaysContinue: true })
  const { verse, loading } = useVerse(chapter, current)

  const prev = neighbourVerse(chapter, current, -1, false)
  const next = neighbourVerse(chapter, current, 1, false)
  const live = player.status === 'playing' || player.status === 'loading'

  const start = async () => {
    setFailed(false)
    setStarted(true)
    if ((await player.play()) === 'failed') setFailed(true)
  }
  const startRef = useRef(start)
  startRef.current = start

  // Arriving here from the previous shloka (the chapter keeps going) starts playing at once.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (consumeAutoplay(chapter, current)) void startRef.current()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [chapter, current])

  useEffect(() => onActiveVerse?.(started ? current : null), [started, current, onActiveVerse])
  useEffect(() => () => onActiveVerse?.(null), [onActiveVerse])

  const step = (ref: VerseRef | null) => {
    if (!ref) return
    if (live) requestAutoplay(ref.chapter, ref.verse)
    setCurrent(ref.verse)
  }
  const fromStart = () => {
    player.stop()
    if (current === 1) return void start()
    requestAutoplay(chapter, 1)
    setCurrent(1)
  }

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1 font-sans text-base font-semibold">
          <Headphones size={20} strokeWidth={1.75} className="text-accent" aria-hidden /> Listen to the whole adhyay
        </h2>
        <span className="font-deva text-xs font-medium text-accent" aria-live="polite">
          {shlokaLabel(current)} / {devanagariNumber(total)}
        </span>
      </div>

      <div className="rounded-lg bg-surface-alt px-3 py-3">
        {loading && !verse ? (
          <div className="space-y-2" aria-busy="true">
            <Skeleton className="mx-auto h-5 w-11/12" />
            <Skeleton className="mx-auto h-5 w-2/3" />
          </div>
        ) : verse ? (
          <p className="sanskrit text-center" lang="sa">
            {bindClosing(verse.slok)}
          </p>
        ) : (
          <p className="text-center text-sm text-muted">The shloka text is not available right now, but the chanting still plays.</p>
        )}
      </div>

      <AudioControls
        player={player}
        chapter={chapter}
        hideAutoNext
        onPlay={() => void start()}
        onPrev={prev ? () => step(prev) : undefined}
        onNext={next ? () => step(next) : undefined}
      />
      {failed && (
        <p role="alert" className="text-sm text-danger">
          This recording could not be played. Connect to the internet, or save this chapter’s audio above to listen offline.
        </p>
      )}
      {current !== 1 && (
        <div>
          <Button variant="secondary" onClick={fromStart}>
            Start from {shlokaLabel(1)}
          </Button>
        </div>
      )}
    </Card>
  )
}
