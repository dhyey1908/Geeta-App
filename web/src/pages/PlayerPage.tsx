import { useEffect, useSyncExternalStore } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Check, ChevronDown, Download, Loader2, Pause, Play, RefreshCw, Repeat, SkipBack, SkipForward } from 'lucide-react'
import { isValidVerseRef } from '@shared/constants.ts'
import { PLAYER_RATES, formatClock, neighbourVerse, progressRatio, rateLabel } from '@shared/player.ts'
import { RECITATION_FAILED_MESSAGE } from '@shared/audio.ts'
import { adhyayaLabel, devanagariNumber, shlokaLabel } from '@shared/sanskrit.ts'
import { shlokaLines } from '@shared/text.ts'
import { useChapters, useVerse } from '../hooks/useContent.ts'
import { useAudioPlayer } from '../hooks/useAudioPlayer.ts'
import { useChapterAudio } from '../hooks/useChapterAudio.ts'
import { useOnline } from '../hooks/useStore.ts'
import { ShlokaText } from '../components/ShlokaText.tsx'
import { useGoBack } from '../lib/useGoBack.ts'
import { audioController } from '../lib/audioController.ts'
import { offlineAudioSupported } from '../lib/audioLibrary.ts'
import { Skeleton, cx } from '../components/ui.tsx'
import NotFoundPage from './NotFoundPage.tsx'

export default function PlayerPage() {
  const params = useParams()
  const chapter = Number(params.chapterNumber)
  const verse = Number(params.verseNumber)
  if (!isValidVerseRef(chapter, verse)) return <NotFoundPage chapter={chapter} verse={verse} />
  return <PlayerView key={`${chapter}.${verse}`} chapter={chapter} verseNum={verse} />
}

function PlayerView({ chapter, verseNum }: { chapter: number; verseNum: number }) {
  const navigate = useNavigate()
  const { goBack, onLinkClick } = useGoBack(`/verse/${chapter}/${verseNum}`)
  const online = useOnline()
  const { chapters } = useChapters()
  const { verse } = useVerse(chapter, verseNum)
  const pb = useSyncExternalStore(audioController.subscribe, audioController.getState)
  const player = useAudioPlayer(chapter, verseNum, (ref) => navigate(`/player/${ref.chapter}/${ref.verse}`, { replace: true }))
  const saved = useChapterAudio(chapter)

  const prev = neighbourVerse(chapter, verseNum, -1)
  const next = neighbourVerse(chapter, verseNum, 1)
  const name = chapters.find((c) => c.chapter_number === chapter)?.name
  const playing = player.status === 'playing'
  const loading = player.status === 'loading'
  const failed = player.status === 'error'
  const whole = player.autoNext || (pb.chapter === chapter && pb.chapterMode)
  const lines = verse ? shlokaLines(verse.slok, devanagariNumber(verseNum)) : []
  const savedAll = saved.saved >= saved.total
  // No timing data exists for the recordings, so the gold line follows the share of the recording played so far.
  const activeLine = (playing || player.status === 'paused') && player.duration > 0 && lines.length > 0 ? Math.min(lines.length - 1, Math.floor((player.position / player.duration) * lines.length)) : -1

  // The reader leaves the player with the back button or Escape.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && goBack()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [goBack])

  const go = (ref: { chapter: number; verse: number } | null) => {
    if (!ref) return
    navigate(`/player/${ref.chapter}/${ref.verse}`, { replace: true })
    void audioController.play(ref.chapter, ref.verse, { chapterMode: whole })
  }
  const cycleRate = () => player.setRate(PLAYER_RATES[(PLAYER_RATES.findIndex((r) => r === player.rate) + 1) % PLAYER_RATES.length])
  const toggleWhole = () => {
    if (whole) {
      player.setAutoNext(false)
      audioController.setChapterMode(false)
    } else {
      player.setRepeat('off')
      player.setAutoNext(true)
    }
  }
  const ratio = progressRatio(player.position, player.duration)

  return (
    <div className="-mx-4 -mt-4 -mb-6 flex min-h-[100dvh] flex-col gap-4 bg-hero-deep px-5 pb-5 pt-2.5 text-on-hero">
      <header className="flex items-center gap-2">
        <Link to={`/verse/${chapter}/${verseNum}`} onClick={onLinkClick} aria-label="Close player" className="-ml-2.5 flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/10">
          <ChevronDown size={24} strokeWidth={2.4} aria-hidden />
        </Link>
        <p className="flex-1 text-center text-sm font-semibold text-gold-text">NOW PLAYING</p>
        <div className="w-[34px]" />
      </header>

      <div className="text-center leading-snug">
        <h1 className="font-deva text-[22px] font-bold">
          {adhyayaLabel(chapter)} · {shlokaLabel(verseNum)}
        </h1>
        <p className="text-sm text-on-hero-body">
          <span className="font-deva">{name ?? ''}</span>
          {name ? ' · ' : ''}Sanskrit recitation
        </p>
      </div>

      <div className="flex min-h-[260px] flex-1 flex-col items-center justify-center gap-1.5 rounded-[28px] bg-hero-panel px-3 py-5 text-center font-deva leading-[1.7]">
        <img src="/logo-full.png" alt="Gita Saarthi logo" width={132} height={132} className="mb-3.5 h-[132px] w-[132px] rounded-[30px] object-cover" />
        {verse ? (
          <ShlokaText lines={lines} size={24} className="w-full" activeLine={activeLine} />
        ) : (
          <div className="w-3/4 space-y-2" aria-busy="true" aria-label="Loading shloka">
            <Skeleton className="mx-auto h-5 w-full !bg-white/20" />
            <Skeleton className="mx-auto h-5 w-2/3 !bg-white/20" />
          </div>
        )}
      </div>

      {failed && (
        <div role="alert" className="flex flex-col gap-2 rounded-2xl bg-hero-panel p-3.5">
          <p className="text-sm font-semibold">{player.error ?? RECITATION_FAILED_MESSAGE[online ? 'unavailable' : 'offline']}</p>
          <button type="button" onClick={() => void player.play()} className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-full bg-gold px-5 text-sm font-bold text-on-gold">
            <RefreshCw size={16} aria-hidden /> Try again
          </button>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <div className="relative py-[19px]">
          <div aria-hidden className="h-1.5 rounded-[3px] bg-white/20">
            <div className="h-1.5 rounded-[3px] bg-gold" style={{ width: `${ratio * 100}%` }} />
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(1, Math.floor(player.duration))}
            step={1}
            value={Math.min(Math.floor(player.position), Math.max(1, Math.floor(player.duration)))}
            disabled={player.duration <= 0}
            onChange={(e) => player.seek(Number(e.target.value))}
            aria-label="Audio position"
            aria-valuetext={`${formatClock(player.position)} of ${formatClock(player.duration)}`}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
          />
        </div>
        <div aria-hidden className="flex justify-between text-[13px] text-on-hero-body">
          <span>{formatClock(player.position)}</span>
          <span>{player.duration > 0 ? formatClock(player.duration) : '–:––'}</span>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label="Repeat this shloka"
          aria-pressed={player.repeat === 'one'}
          onClick={() => {
            if (player.repeat === 'one') return player.setRepeat('off')
            // Repeating one shloka and playing the whole chapter exclude each other.
            player.setAutoNext(false)
            audioController.setChapterMode(false)
            player.setRepeat('one')
          }}
          className={cx('flex h-12 w-12 items-center justify-center rounded-full', player.repeat === 'one' ? 'bg-gold text-on-gold' : 'bg-white/10 text-on-hero')}
        >
          <Repeat size={22} aria-hidden />
        </button>
        <button type="button" aria-label="Previous shloka" disabled={!prev} onClick={() => go(prev)} className="flex h-14 w-14 items-center justify-center disabled:opacity-40">
          <SkipBack size={28} fill="currentColor" aria-hidden />
        </button>
        <button
          type="button"
          aria-label={loading ? 'Loading audio' : playing ? 'Pause' : 'Play'}
          onClick={() => (playing || loading ? player.pause() : player.status === 'paused' ? player.resume() : void player.play())}
          className="flex h-20 w-20 items-center justify-center rounded-full bg-gold text-on-gold"
        >
          {loading ? <Loader2 size={30} className="animate-spin" aria-hidden /> : playing ? <Pause size={30} fill="currentColor" strokeWidth={0} aria-hidden /> : <Play size={30} fill="currentColor" strokeWidth={0} aria-hidden />}
        </button>
        <button type="button" aria-label="Next shloka" disabled={!next} onClick={() => go(next)} className="flex h-14 w-14 items-center justify-center disabled:opacity-40">
          <SkipForward size={28} fill="currentColor" aria-hidden />
        </button>
        <button type="button" aria-label={`Playback speed ${rateLabel(player.rate)}, tap to change`} onClick={cycleRate} className="h-12 w-12 rounded-full border border-white/30 text-sm font-bold">
          {rateLabel(player.rate)}
        </button>
      </div>

      <div className="flex flex-col gap-2">
        <button type="button" role="switch" aria-checked={whole} onClick={toggleWhole} className="flex min-h-14 items-center justify-between rounded-2xl bg-hero-panel px-4 text-base font-semibold">
          Play whole chapter
          <span aria-hidden className={cx('flex h-[26px] w-11 items-center rounded-full px-[3px]', whole ? 'justify-end bg-gold' : 'justify-start bg-white/25')}>
            <span className={cx('h-5 w-5 rounded-full', whole ? 'bg-hero-deep' : 'bg-on-hero')} />
          </span>
        </button>
        {offlineAudioSupported && (
          <button
            type="button"
            disabled={savedAll || saved.running || !online}
            onClick={() => void saved.download()}
            className="flex min-h-14 items-center justify-between rounded-2xl bg-hero-panel px-4 text-base font-semibold disabled:opacity-80"
          >
            {savedAll ? 'Chapter saved for offline' : saved.running ? `Saving… ${saved.done}/${saved.total}` : saved.saved > 0 ? `Finish saving chapter · ${saved.saved}/${saved.total}` : 'Save chapter for offline'}
            {savedAll ? <Check size={22} aria-hidden /> : saved.running ? <Loader2 size={22} className="animate-spin" aria-hidden /> : <Download size={22} aria-hidden />}
          </button>
        )}
        {saved.error && (
          <p role="alert" className="px-1 text-sm text-gold-text">
            {saved.error}
          </p>
        )}
        {!online && !savedAll && <p className="px-1 text-sm text-on-hero-body">You are offline. Connect to the internet to save this chapter.</p>}
      </div>
    </div>
  )
}
