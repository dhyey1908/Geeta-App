import { bindClosing } from '@shared/text.ts'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Bookmark, CheckCircle2, Compass, Sparkles, StickyNote } from 'lucide-react'
import type { Chapter, DailyShloka } from '@shared/types.ts'
import { CHAPTER_VERSE_COUNTS } from '@shared/constants.ts'
import { SANSKRIT_LABELS as SA, adhyayaShort, shlokaCountLabel, verseRefLabel } from '@shared/sanskrit.ts'
import { chapterProgress, continueTarget, overallProgress } from '@shared/progress.ts'
import { primaryTranslation } from '@shared/verseContent.ts'
import { truncate } from '@shared/text.ts'
import { useDailyShloka, useGujarati, useVerse } from '../hooks/useContent.ts'
import { useProgress, useSettings } from '../hooks/useStore.ts'
import { BookmarkButton, ShareButton } from './common.tsx'
import { CompactAudioPlayer } from './AudioPlayer.tsx'
import { useAudioPlayer } from '../hooks/useAudioPlayer.ts'
import { Card, ErrorState, ProgressBar, Skeleton } from './ui.tsx'

/** Chanting audio for the Daily Shloka. */
function DailyAudio({ chapter, verse }: { chapter: number; verse: number }) {
  const player = useAudioPlayer(chapter, verse)
  const [failed, setFailed] = useState(false)
  const start = async () => {
    setFailed(false)
    if ((await player.play()) === 'failed') setFailed(true)
  }
  return <CompactAudioPlayer player={player} failed={failed} onPlay={() => void start()} />
}

function DailyBody({ daily }: { daily: DailyShloka }) {
  const { verse, loading, error, retry } = useVerse(daily.chapter, daily.verse)
  const { settings } = useSettings()
  const { state: gu } = useGujarati(verse, settings.preferredLanguage === 'gu')

  let translation = ''
  let attribution = ''
  if (verse) {
    if (settings.preferredLanguage === 'gu' && gu.status === 'ready') {
      translation = gu.text
      attribution = 'Gujarati (machine translated)'
    } else {
      translation = primaryTranslation(verse, settings.preferredLanguage === 'en' ? 'en' : 'hi')?.text ?? ''
    }
  }

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <h2 className="inline-flex items-center gap-1 rounded-full bg-surface-alt px-2 py-1 font-sans text-xs font-medium text-accent">
          <Sparkles size={15} aria-hidden /> <span className="font-deva">{SA.dailyShloka}</span>
        </h2>
        <span className="text-xs font-medium text-muted">
          <span className="font-deva">{verseRefLabel(daily.chapter, daily.verse)}</span>
        </span>
      </div>
      {loading && !verse ? (
        <div className="space-y-2 py-2" aria-busy="true" aria-label="Loading daily shloka">
          <Skeleton className="mx-auto h-5 w-11/12" />
          <Skeleton className="mx-auto h-5 w-3/4" />
          <Skeleton className="mt-4 h-4 w-full" />
        </div>
      ) : error || !verse ? (
        <ErrorState message={error ?? 'Could not load the daily shloka.'} onRetry={retry} offline={/offline/i.test(error ?? '')} />
      ) : (
        <div className="animate-fade-up flex flex-col gap-4">
          <p className="sanskrit py-2 text-center" lang="sa">
            {bindClosing(verse.slok)}
          </p>
          <DailyAudio key={`${verse.chapter}.${verse.verse}`} chapter={verse.chapter} verse={verse.verse} />
          {translation && (
            <div className="flex flex-col gap-1 border-t border-line pt-4">
              <p className="translation-text text-fg" lang={settings.preferredLanguage === 'en' ? 'en' : 'hi'}>
                {truncate(translation, 260)}
              </p>
              {attribution && <p className="text-xs text-muted">— {attribution}</p>}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="-ml-2 flex gap-1">
              <BookmarkButton chapter={verse.chapter} verse={verse.verse} slok={verse.slok} />
              <ShareButton chapter={verse.chapter} verse={verse.verse} />
            </div>
            <Link
              to={`/verse/${verse.chapter}/${verse.verse}`}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-accent px-6 text-sm font-semibold text-on-accent transition-colors hover:opacity-90"
            >
              Study Shloka
            </Link>
          </div>
        </div>
      )}
    </>
  )
}

export function DailyShlokaCard() {
  const daily = useDailyShloka()
  return (
    <Card className="relative flex flex-col gap-4 overflow-hidden border-accent shadow-sm">
      {/* Faint Om watermark (daily shloka card only) */}
      <svg
        className="pointer-events-none absolute -right-2 -top-2 h-28 w-28 select-none text-accent opacity-[0.05]"
        viewBox="0 0 100 100"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden
      >
        <circle cx="50" cy="50" r="42" strokeDasharray="4 4" />
        <circle cx="50" cy="50" r="28" />
        <path d="M35 55c0-10 12-16 20-10 6 4 4 14-4 16 10 2 16 10 12 18-4 8-16 8-24 2M62 36c4-4 10-4 14 0M54 24c2 2 6 2 8 0" strokeLinecap="round" />
      </svg>
      {daily ? (
        <DailyBody key={daily.date} daily={daily} />
      ) : (
        <div className="space-y-2" aria-busy="true">
          <Skeleton className="h-5 w-1/3" />
          <Skeleton className="h-5 w-full" />
        </div>
      )}
    </Card>
  )
}

export function ContinueReadingCard({ chapters }: { chapters: readonly Chapter[] }) {
  const { state } = useProgress()
  const target = continueTarget(state)
  const overall = overallProgress(state)

  if (!target) {
    return (
      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-[17px] font-semibold">Start your journey</h2>
          <p className="text-sm text-muted">Begin with Chapter 1, the Arjuna Vishada Yoga.</p>
        </div>
        <Link to="/verse/1/1" className="inline-flex min-h-11 items-center rounded-full bg-accent px-6 text-sm font-semibold text-on-accent">
          Begin reading
        </Link>
      </Card>
    )
  }
  const chapter = chapters.find((c) => c.chapter_number === target.chapter)
  return (
    <Card className="flex flex-col gap-2">
      <span className="text-[11px] font-medium uppercase tracking-wider text-accent">Continue reading</span>
      <h2 className="font-deva text-[18px] font-semibold leading-7">
        {verseRefLabel(target.chapter, target.verse)}
        {chapter && <> · {chapter.name}</>}
      </h2>
      <ProgressBar value={overall.read / overall.total} label="Overall reading progress" />
      <div className="flex items-center justify-between gap-2 pt-1">
        <p className="text-xs tabular-nums text-muted">
          {overall.read} of {overall.total} verses read ({overall.percent}%)
        </p>
        <Link
          to={`/verse/${target.chapter}/${target.verse}`}
          className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface-alt px-4 text-sm font-semibold text-accent transition-colors hover:border-accent"
        >
          {target.atEnd ? 'Read again' : 'Continue'}
        </Link>
      </div>
    </Card>
  )
}

export function ProgressSummary() {
  const { state } = useProgress()
  const overall = overallProgress(state)
  return (
    <section aria-label="Reading progress" className="flex flex-col gap-2 rounded-card border border-line bg-surface-alt p-4">
      <div className="flex items-baseline justify-between">
        <span className="font-serif text-[28px] font-semibold leading-[34px] tabular-nums">{overall.percent}%</span>
        <span className="text-xs font-medium text-muted">Overall journey</span>
      </div>
      <ProgressBar className="bg-surface-high" value={overall.read / overall.total} label="Overall Bhagavad Gita reading progress" />
      <dl className="grid grid-cols-2 gap-4 pt-1">
        <div className="flex flex-col">
          <dt className="text-xs text-muted">Verses read</dt>
          <dd className="text-base font-semibold tabular-nums">
            {overall.read} / {overall.total}
          </dd>
        </div>
        <div className="flex flex-col">
          <dt className="text-xs text-muted">Chapters completed</dt>
          <dd className="text-base font-semibold tabular-nums">
            {overall.completedChapters} / {overall.totalChapters}
          </dd>
        </div>
      </dl>
    </section>
  )
}

export function QuickLinks() {
  const items = [
    { to: '/read', label: 'Chapters', icon: BookOpen },
    { to: '/explore', label: 'Life Wisdom', icon: Compass },
    { to: '/saved/bookmarks', label: 'Bookmarks', icon: Bookmark },
    { to: '/saved/notes', label: 'My Notes', icon: StickyNote },
  ]
  return (
    <nav aria-label="Quick links" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {items.map(({ to, label, icon: Icon }) => (
        <Link
          key={to}
          to={to}
          className="flex min-h-[76px] items-center gap-2 rounded-card border border-line bg-surface p-4 text-base font-semibold transition-colors hover:border-accent"
        >
          <Icon size={22} strokeWidth={1.75} className="shrink-0 text-accent" aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  )
}

export function ChapterCard({ chapter }: { chapter: Chapter }) {
  const { state } = useProgress()
  const p = chapterProgress(state, chapter.chapter_number)
  return (
    <Link
      to={`/chapter/${chapter.chapter_number}`}
      className="flex flex-col gap-1 rounded-card border border-line bg-surface p-4 transition-colors hover:border-accent"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-surface-alt px-2 py-0.5 text-[11px] font-medium font-deva text-accent">{adhyayaShort(chapter.chapter_number)}</span>
        {p.complete ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-success">
            <CheckCircle2 size={15} aria-hidden /> <span className="font-deva">{SA.completed}</span>
          </span>
        ) : (
          <span className="text-xs tabular-nums text-muted">
            {p.read}/{p.total}
          </span>
        )}
      </div>
      <h3 className="font-deva text-[18px] font-semibold leading-7" lang="sa">{chapter.name}</h3>
      <p className="text-xs text-muted">
        <span className="font-deva">{shlokaCountLabel(CHAPTER_VERSE_COUNTS[chapter.chapter_number - 1])}</span> · {chapter.translation}
      </p>
    </Link>
  )
}

export function ChaptersSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2" aria-busy="true" aria-label="Loading chapters">
      {Array.from({ length: count }, (_, i) => (
        <Card key={i} className="space-y-2">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-4 w-full" />
        </Card>
      ))}
    </div>
  )
}

/** Full chapter row used on the Read tab: transliteration, meaning and a per-chapter progress bar. */
export function ReadChapterCard({ chapter }: { chapter: Chapter }) {
  const { state } = useProgress()
  const p = chapterProgress(state, chapter.chapter_number)
  const ratio = p.total ? p.read / p.total : 0
  return (
    <Link
      to={`/chapter/${chapter.chapter_number}`}
      className="flex flex-col gap-1 rounded-card border border-line bg-surface p-4 transition-colors hover:border-accent"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-surface-alt px-2 py-0.5 text-[11px] font-medium font-deva text-accent">{adhyayaShort(chapter.chapter_number)}</span>
          <span className="font-deva text-xs text-muted">{shlokaCountLabel(CHAPTER_VERSE_COUNTS[chapter.chapter_number - 1])}</span>
        </div>
        {p.complete && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-success">
            <CheckCircle2 size={15} aria-hidden /> <span className="font-deva">{SA.completed}</span>
          </span>
        )}
      </div>
      <h2 className="font-deva text-[18px] font-semibold leading-7" lang="sa">{chapter.name}</h2>
      <p className="text-xs italic text-muted">{chapter.transliteration}</p>
      <p className="text-xs text-muted">
        {chapter.translation} · {chapter.meaning.en}
      </p>
      <div className="flex items-center gap-2 pt-1">
        <div
          role="progressbar"
          aria-label={`Chapter ${chapter.chapter_number} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(ratio * 100)}
          className="h-1 flex-1 overflow-hidden rounded-full bg-surface-high"
        >
          <div className={p.complete ? 'h-full rounded-full bg-success' : 'h-full rounded-full bg-accent'} style={{ width: `${ratio * 100}%` }} />
        </div>
        <span className={`text-[11px] font-medium tabular-nums ${p.complete ? 'text-success' : 'text-muted'}`}>
          {p.read}/{p.total}
        </span>
      </div>
    </Link>
  )
}

/** Compact overall-progress strip shown at the top of the Read tab. */
export function ReadingProgressStrip() {
  const { state } = useProgress()
  const overall = overallProgress(state)
  return (
    <section aria-label="Reading progress" className="flex flex-col gap-2 rounded-card border border-line bg-surface-alt p-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">Reading progress</span>
        <span className="text-xs font-medium tabular-nums text-accent">
          {overall.read} / {overall.total} · {overall.percent}%
        </span>
      </div>
      <ProgressBar className="bg-surface-high" value={overall.read / overall.total} label="Overall Bhagavad Gita reading progress" />
    </section>
  )
}
