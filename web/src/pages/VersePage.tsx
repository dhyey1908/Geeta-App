import { useEffect, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Bookmark, CheckCircle2, ChevronLeft, ChevronRight, Share2 } from 'lucide-react'
import { CHAPTER_VERSE_COUNTS, TOTAL_CHAPTERS, isValidVerseRef, verseCount } from '@shared/constants.ts'
import { orderedTranslationLanguages } from '@shared/settings.ts'
import { useGujarati, useVerse } from '../hooks/useContent.ts'
import { useBookmarks, useProgress, useSettings } from '../hooks/useStore.ts'
import { useApp } from '../context/AppContext.tsx'
import { CommentarySection, ListenCard, SlokaCard, TranslationsSection } from '../components/VerseParts.tsx'
import { VerseNotes } from '../components/Notes.tsx'
import { Card, ContextHeader, ErrorState, IconButton, Skeleton, cx } from '../components/ui.tsx'
import NotFoundPage from './NotFoundPage.tsx'
import { shlokaLabel, devanagariNumber } from '@shared/sanskrit.ts'

function neighbour(chapter: number, verse: number, dir: 1 | -1): { chapter: number; verse: number } | null {
  const next = verse + dir
  if (next >= 1 && next <= verseCount(chapter)) return { chapter, verse: next }
  const nextChapter = chapter + dir
  if (nextChapter < 1 || nextChapter > TOTAL_CHAPTERS) return null
  return { chapter: nextChapter, verse: dir === 1 ? 1 : CHAPTER_VERSE_COUNTS[nextChapter - 1] }
}

export default function VersePage() {
  const params = useParams()
  const chapter = Number(params.chapterNumber)
  const verse = Number(params.verseNumber)
  if (!isValidVerseRef(chapter, verse)) return <NotFoundPage />
  return <VerseView chapter={chapter} verseNum={verse} />
}

/** Round, outlined icon button used in the verse action row (design: 44px circle on a card surface). */
function RoundAction({ active, className, ...props }: { icon: typeof Bookmark; label: string; active?: boolean; onClick: () => void; className?: string }) {
  const Icon = props.icon
  return (
    <button
      type="button"
      aria-label={props.label}
      title={props.label}
      aria-pressed={active}
      onClick={props.onClick}
      className={cx('inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface transition-colors hover:border-accent', active ? 'text-accent' : 'text-muted', className)}
    >
      <Icon size={20} strokeWidth={1.75} fill={active ? 'currentColor' : 'none'} aria-hidden />
    </button>
  )
}

function VerseView({ chapter, verseNum }: { chapter: number; verseNum: number }) {
  const navigate = useNavigate()
  const { verse, loading, error, retry } = useVerse(chapter, verseNum)
  const { settings } = useSettings()
  const progress = useProgress()
  const bookmarks = useBookmarks()
  const { openShare } = useApp()
  const gu = useGujarati(verse, settings.visibleTranslations.gu)
  const read = progress.isRead(chapter, verseNum)
  const bookmarked = bookmarks.isBookmarked(chapter, verseNum)
  const prev = neighbour(chapter, verseNum, -1)
  const next = neighbour(chapter, verseNum, 1)
  const touch = useRef<{ x: number; y: number } | null>(null)

  const goto = (ref: { chapter: number; verse: number } | null) => ref && navigate(`/verse/${ref.chapter}/${ref.verse}`)

  // Remember the last visited verse for "Continue reading".
  const { setLast } = progress
  useEffect(() => {
    setLast(chapter, verseNum)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapter, verseNum])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && /^(input|textarea|select)$/i.test(target.tagName)) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'ArrowLeft' && prev) navigate(`/verse/${prev.chapter}/${prev.verse}`)
      if (e.key === 'ArrowRight' && next) navigate(`/verse/${next.chapter}/${next.verse}`)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [prev, next, navigate])

  return (
    <div
      className="mx-auto max-w-3xl"
      onTouchStart={(e) => {
        const t = e.touches[0]
        touch.current = { x: t.clientX, y: t.clientY }
      }}
      onTouchEnd={(e) => {
        const start = touch.current
        touch.current = null
        if (!start) return
        const t = e.changedTouches[0]
        const dx = t.clientX - start.x
        const dy = t.clientY - start.y
        if (Math.abs(dx) > 70 && Math.abs(dy) < 40) goto(dx < 0 ? next : prev)
      }}
    >
      <ContextHeader
        left={<IconButton icon={ArrowLeft} label={`Back to chapter ${chapter}`} className="text-fg" onClick={() => navigate(`/chapter/${chapter}`)} />}
        center={
          <div className="flex items-center gap-1">
            <IconButton icon={ChevronLeft} label="Previous verse" disabled={!prev} onClick={() => goto(prev)} />
            <span className="font-deva text-sm font-semibold">
              {shlokaLabel(verseNum)} / {devanagariNumber(verseCount(chapter))}
            </span>
            <IconButton icon={ChevronRight} label="Next verse" disabled={!next} onClick={() => goto(next)} />
          </div>
        }
      />

      {loading && !verse ? (
        <div className="space-y-4" aria-busy="true" aria-label="Loading verse">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : error || !verse ? (
        <Card>
          <ErrorState message={error ?? 'Verse not found.'} onRetry={retry} offline={/offline/i.test(error ?? '')} />
        </Card>
      ) : (
        <div key={`${chapter}.${verseNum}`} className="animate-fade-up flex flex-col gap-6">
          <SlokaCard verse={verse} showTransliteration={settings.showTransliteration} />

          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1">
              <RoundAction
                icon={Bookmark}
                active={bookmarked}
                label={bookmarked ? `Remove bookmark ${chapter}.${verseNum}` : `Bookmark ${chapter}.${verseNum}`}
                onClick={() => bookmarks.toggle({ chapter, verse: verseNum, slok: verse.slok })}
              />
              <RoundAction icon={Share2} label={`Share verse ${chapter}.${verseNum}`} onClick={() => openShare({ chapter, verse: verseNum })} />
            </div>
            <button
              type="button"
              aria-pressed={read}
              onClick={() => (read ? progress.unmarkRead(chapter, verseNum) : progress.markRead(chapter, verseNum))}
              className={cx(
                'inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-xs font-medium transition-colors',
                read ? 'border border-line bg-surface text-accent' : 'bg-accent text-on-accent hover:opacity-90',
              )}
            >
              <CheckCircle2 size={18} aria-hidden />
              {read ? 'Read' : 'Mark as read'}
            </button>
          </div>

          <ListenCard verse={verse} gujarati={gu.state} onNavigate={goto} />
          <TranslationsSection verse={verse} order={orderedTranslationLanguages(settings)} gujarati={gu.state} onRetryGujarati={gu.retry} />
          <CommentarySection key={`c-${chapter}.${verseNum}`} verse={verse} defaultAuthor={settings.commentaryAuthor} />
          <VerseNotes chapter={chapter} verse={verseNum} />
        </div>
      )}

      <nav aria-label="Verse navigation" className="mt-6 flex flex-col gap-2 pt-1">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!prev}
            onClick={() => goto(prev)}
            className="min-h-11 rounded-full border border-line bg-surface px-4 text-sm font-semibold transition-colors hover:border-accent disabled:pointer-events-none disabled:opacity-50"
          >
            ← {prev ? `${prev.chapter}.${prev.verse}` : 'Start'}
          </button>
          <button
            type="button"
            disabled={!next}
            onClick={() => goto(next)}
            className="min-h-11 rounded-full border border-line bg-surface px-4 text-sm font-semibold transition-colors hover:border-accent disabled:pointer-events-none disabled:opacity-50"
          >
            {next ? `${next.chapter}.${next.verse}` : 'End'} →
          </button>
        </div>
        <p className="text-center text-xs text-muted md:hidden">Swipe left or right to change verse</p>
      </nav>
    </div>
  )
}
