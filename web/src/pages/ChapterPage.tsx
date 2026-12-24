import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Bookmark, Check, CloudDownload, Loader2 } from 'lucide-react'
import type { Chapter } from '@shared/types.ts'
import { TOTAL_CHAPTERS } from '@shared/constants.ts'
import { chapterProgress } from '@shared/progress.ts'
import { chapterStatus } from '@shared/content.ts'
import { content } from '../services/index.ts'
import { errorMessage } from '../hooks/useContent.ts'
import { useBookmarks, useDownloads, useProgress } from '../hooks/useStore.ts'
import { Card, ContextHeader, ErrorState, IconButton, ProgressBar, Skeleton, cx } from '../components/ui.tsx'
import NotFoundPage from './NotFoundPage.tsx'
import { ChapterListen } from '../components/ChapterListen.tsx'
import { adhyayaLabel } from '@shared/sanskrit.ts'

export default function ChapterPage() {
  const params = useParams()
  const chapterNum = Number(params.chapterNumber)
  if (!Number.isInteger(chapterNum) || chapterNum < 1 || chapterNum > TOTAL_CHAPTERS) return <NotFoundPage />
  return <ChapterView key={chapterNum} chapterNum={chapterNum} />
}

function ChapterView({ chapterNum }: { chapterNum: number }) {
  const navigate = useNavigate()
  const [chapter, setChapter] = useState<Chapter | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [showAll, setShowAll] = useState(false)
  const [listening, setListening] = useState<number | null>(null)
  const { state: progress } = useProgress()
  const { isBookmarked } = useBookmarks()
  const { state: dl, manager } = useDownloads()

  useEffect(() => {
    let cancelled = false
    setError(null)
    content
      .getChapter(chapterNum)
      .then((c) => !cancelled && setChapter(c))
      .catch((e) => !cancelled && setError(errorMessage(e, 'Could not load this chapter.')))
    return () => {
      cancelled = true
    }
  }, [chapterNum, attempt])

  const header = (
    <ContextHeader
      left={<IconButton icon={ArrowLeft} label="Back to chapters" className="text-fg" onClick={() => navigate('/read')} />}
      center={<span className="font-deva text-[17px] font-semibold">{adhyayaLabel(chapterNum)}</span>}
    />
  )

  if (error) {
    return (
      <>
        {header}
        <ErrorState message={error} onRetry={() => setAttempt((n) => n + 1)} offline />
      </>
    )
  }
  if (!chapter) {
    return (
      <>
        {header}
        <div className="space-y-4" aria-busy="true">
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </>
    )
  }

  const p = chapterProgress(progress, chapterNum)
  const available = dl.available[chapterNum] ?? 0
  const status = chapterStatus(available, chapter.verses_count)
  const downloading = dl.running && dl.chapter === chapterNum
  const live = dl.progress[chapterNum]
  const lastVerse = progress.last?.chapter === chapterNum ? progress.last.verse : null

  return (
    <div className="animate-fade-up">
      {header}
      <div className="flex flex-col gap-6">
        <Card className="flex flex-col gap-2 p-4 shadow-sm">
          <span className="text-[11px] font-medium tracking-wider text-accent font-deva">{adhyayaLabel(chapter.chapter_number)}</span>
          <h1 className="font-deva text-2xl font-semibold leading-9" lang="sa">{chapter.name}</h1>
          <p className="text-xs italic text-muted">{chapter.transliteration}</p>
          <p className="text-sm">
            {chapter.translation} · {chapter.meaning.en}
          </p>
          <p className={cx('whitespace-pre-line pt-1 text-xs leading-[18px] text-muted', !showAll && 'line-clamp-3')}>{chapter.summary.en}</p>
          <button type="button" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll} className="min-h-9 self-start text-xs font-medium text-accent">
            {showAll ? 'Show less' : 'Read more'}
          </button>

          <div className="flex flex-col gap-1 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted">Progress</span>
              <span className="text-xs font-medium tabular-nums text-accent">
                {p.read}/{p.total} read
              </span>
            </div>
            <ProgressBar value={p.total ? p.read / p.total : 0} label={`Chapter ${chapterNum} progress`} />
          </div>

          <div className="flex flex-col gap-2 pt-2">
            <button
              type="button"
              disabled={status === 'complete' || dl.running}
              onClick={() => void manager.downloadChapter(chapterNum)}
              className={cx(
                'inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-line px-4 text-sm font-semibold transition-colors disabled:pointer-events-none',
                downloading ? 'bg-surface-high text-fg' : 'bg-surface-alt text-accent hover:border-accent',
                status === 'complete' && 'opacity-80',
              )}
            >
              {downloading ? <Loader2 size={18} className="animate-spin text-accent" aria-hidden /> : <CloudDownload size={18} strokeWidth={1.75} aria-hidden />}
              <span className="tabular-nums">
                {status === 'complete' ? 'Available offline' : downloading ? `Downloading ${live?.done ?? 0}/${live?.total ?? chapter.verses_count}` : 'Download for offline'}
              </span>
            </button>
            {status === 'partial' && !downloading && (
              <span className="text-center text-xs text-muted">
                {available} of {chapter.verses_count} verses saved
              </span>
            )}
            {dl.error && dl.chapter === null && status !== 'complete' && <span className="text-center text-xs text-danger">{dl.error}</span>}
          </div>
        </Card>

        <ChapterListen chapter={chapterNum} total={chapter.verses_count} onActiveVerse={setListening} />

        <section aria-labelledby="verses-heading" className="flex flex-col gap-4">
          <h2 id="verses-heading" className="font-serif text-xl font-semibold">
            Select verse ({chapter.verses_count} verses)
          </h2>
          <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8">
            {Array.from({ length: chapter.verses_count }, (_, i) => {
              const v = i + 1
              const read = progress.completed[String(chapterNum)]?.includes(v) ?? false
              const marked = isBookmarked(chapterNum, v)
              const current = lastVerse === v
              const heard = listening === v
              return (
                <li key={v}>
                  <Link
                    to={`/verse/${chapterNum}/${v}`}
                    aria-label={`Verse ${v}${read ? ', read' : ''}${marked ? ', bookmarked' : ''}`}
                    aria-current={current ? 'true' : undefined}
                    data-listening={heard ? 'true' : undefined}
                    className={cx(
                      'relative flex min-h-[52px] items-center justify-center rounded-tile border text-sm font-semibold tabular-nums transition-colors',
                      heard && 'ring-2 ring-accent ring-offset-2 ring-offset-bg',
                      current
                        ? 'border-accent bg-accent text-on-accent'
                        : read
                          ? 'border-accent bg-surface-alt text-accent'
                          : 'border-line bg-surface text-fg hover:border-accent',
                    )}
                  >
                    {v}
                    {read && !current && <Check size={12} className="absolute right-1 top-1" aria-hidden />}
                    {marked && <Bookmark size={12} fill="currentColor" className={cx('absolute bottom-1 right-1', current ? 'text-on-accent' : 'text-accent')} aria-hidden />}
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      </div>
    </div>
  )
}
