import { Link, useNavigate } from 'react-router-dom'
import { Flame, Play, SlidersHorizontal } from 'lucide-react'
import { bindClosing, shlokaLines } from '@shared/text.ts'
import { currentStreak } from '@shared/progress.ts'
import { adhyayaLabel, devanagariNumber } from '@shared/sanskrit.ts'
import { useDailyShloka, useVerse } from '../hooks/useContent.ts'
import { useMeaning } from '../hooks/useMeaning.ts'
import { useProgress } from '../hooks/useStore.ts'
import { audioController } from '../lib/audioController.ts'
import { ShlokaText } from '../components/ShlokaText.tsx'
import { Skeleton } from '../components/ui.tsx'
import { ContinueCard } from '../components/ContinueCard.tsx'

/** (label, topic) pairs for "How do you feel today?" — each opens the matching life topic. */
const FEELINGS = [
  { label: 'Angry', topic: 'anger' },
  { label: 'Afraid', topic: 'fear' },
  { label: 'Stressed', topic: 'stress-anxiety' },
  { label: 'Confused', topic: 'decision-making' },
  { label: 'Low', topic: 'self-confidence' },
] as const

function greeting(now: Date = new Date()): string {
  const h = now.getHours()
  return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 21 ? 'Good evening' : 'Good night'
}

function Header() {
  const { state } = useProgress()
  const streak = currentStreak(state)
  return (
    <header className="-mx-4 -mt-4 flex items-center gap-2.5 px-4 pb-2.5 pt-3.5">
      <img src="/logo-small.png" alt="Gita Saarthi logo" width={72} height={72} className="h-[72px] w-[72px] shrink-0 rounded-[18px] object-cover" />
      <div className="min-w-0 flex-1 leading-tight">
        <div className="text-[13px] text-muted">{greeting()}</div>
        <div className="whitespace-nowrap font-deva text-[19px] font-bold">गीता सारथी</div>
      </div>
      {streak > 0 && (
        <div className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-accent-soft px-3 text-sm font-bold text-streak" aria-label={`${streak} day reading streak`}>
          <Flame size={16} className="text-progress" fill="currentColor" strokeWidth={0} aria-hidden />
          {streak} {streak === 1 ? 'day' : 'days'}
        </div>
      )}
      <Link to="/settings" aria-label="Settings" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fg hover:bg-surface-alt">
        <SlidersHorizontal size={22} strokeWidth={2} aria-hidden />
      </Link>
    </header>
  )
}

function Hero() {
  const daily = useDailyShloka()
  const { verse } = useVerse(daily?.chapter ?? 1, daily?.verse ?? 1)
  const ready = !!daily && !!verse && verse.chapter === daily.chapter && verse.verse === daily.verse
  const meaning = useMeaning(ready ? verse : null)
  const navigate = useNavigate()

  // Listen starts the recitation and opens the full player, where a failure shows its message and Try again.
  const listen = () => {
    if (!daily) return
    void audioController.play(daily.chapter, daily.verse)
    navigate(`/player/${daily.chapter}/${daily.verse}`)
  }
  const lines = ready ? shlokaLines(verse.slok) : []

  return (
    <section aria-label="Today's shloka" className="flex flex-col gap-2.5 rounded-[24px] bg-hero px-5 py-[18px] text-on-hero">
      <div className="flex items-center justify-between text-[13px] font-semibold text-gold-text">
        <h2 className="text-[13px] font-semibold">TODAY'S SHLOKA</h2>
        {daily && (
          <span className="font-deva">
            {adhyayaLabel(daily.chapter)} · {devanagariNumber(daily.verse)}
          </span>
        )}
      </div>
      {!ready ? (
        <div className="space-y-2.5 py-1" aria-busy="true" aria-label="Loading today's shloka">
          <Skeleton className="mx-auto h-5 w-3/5 !bg-white/20" />
          <Skeleton className="mx-auto h-5 w-2/3 !bg-white/20" />
          <Skeleton className="mx-auto h-5 w-1/2 !bg-white/20" />
          <Skeleton className="mx-auto h-4 w-5/6 !bg-white/20" />
        </div>
      ) : (
        <>
          <ShlokaText lines={lines} size={21} className="text-center font-deva leading-[1.6]" />
          {meaning.text && (
            <p className="line-clamp-4 text-center text-[15px] leading-[1.55] text-on-hero-body" lang={meaning.lang} dir="auto">
              {bindClosing(meaning.text)}
            </p>
          )}
        </>
      )}
      <div className="flex gap-2.5">
        <button
          type="button"
          onClick={listen}
          disabled={!daily}
          className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-gold text-base font-bold text-on-gold disabled:opacity-60"
        >
          <Play size={16} fill="currentColor" strokeWidth={0} aria-hidden />
          Listen
        </button>
        <Link
          to={daily ? `/verse/${daily.chapter}/${daily.verse}` : '/read'}
          className="box-border flex h-12 flex-1 items-center justify-center rounded-full border-[1.5px] border-gold-text text-base font-semibold text-on-hero"
        >
          Read meaning
        </Link>
      </div>
    </section>
  )
}

function Feelings() {
  const chip = 'flex h-11 items-center justify-center rounded-[14px] text-sm font-semibold'
  return (
    <section aria-labelledby="feel" className="flex flex-col gap-2">
      <h2 id="feel" className="text-base font-bold">
        How do you feel today?
      </h2>
      <div className="grid grid-cols-3 gap-2">
        {FEELINGS.map((f) => (
          <Link key={f.topic} to={`/explore/${f.topic}`} className={`${chip} border border-line bg-surface text-fg`}>
            {f.label}
          </Link>
        ))}
        <Link to="/explore" className={`${chip} bg-hero text-on-hero`}>
          All topics
        </Link>
      </div>
    </section>
  )
}

export default function HomePage() {
  return (
    <div className="flex flex-col gap-3">
      <Header />
      <Hero />
      <ContinueCard />
      <Feelings />
    </div>
  )
}
