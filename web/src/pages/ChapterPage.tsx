import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Check, ChevronRight, Download, Loader2 } from 'lucide-react'
import type { Chapter } from '@shared/types.ts'
import { TOTAL_CHAPTERS } from '@shared/constants.ts'
import { chapterProgress, continueTarget } from '@shared/progress.ts'
import { chapterStatus } from '@shared/content.ts'
import { adhyayaLabel } from '@shared/sanskrit.ts'
import { content } from '../services/index.ts'
import { errorMessage } from '../hooks/useContent.ts'
import { useDownloads, useOnline, useProgress, useSettings } from '../hooks/useStore.ts'
import { BTN_OUTLINE, BackHeader, ErrorState, Skeleton, cx } from '../components/ui.tsx'
import NotFoundPage from './NotFoundPage.tsx'

export default function ChapterPage() {
  const params = useParams()
  const chapterNum = Number(params.chapterNumber)
  if (!Number.isInteger(chapterNum) || chapterNum < 1 || chapterNum > TOTAL_CHAPTERS) return <NotFoundPage chapter={chapterNum} />
  return <ChapterView key={chapterNum} chapterNum={chapterNum} />
}

function VerseRow({ chapter, verse, read, current }: { chapter: number; verse: number; read: boolean; current: boolean }) {
  return (
    <Link
      to={`/verse/${chapter}/${verse}`}
      aria-current={current ? 'true' : undefined}
      className={cx('flex min-h-14 items-center gap-3 rounded-[18px] border border-line px-4', current ? 'bg-accent-soft' : 'bg-surface')}
    >
      <span className="min-w-0 flex-1 text-[17px] font-semibold">Shloka <span className="font-bold text-accent">{verse}</span></span>
      {current && <span className="shrink-0 rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-on-accent">Continue</span>}
      {read ? (
        <span role="img" aria-label="Read" className="text-success">
          <Check size={20} strokeWidth={2.4} aria-hidden />
        </span>
      ) : (
        <ChevronRight size={18} strokeWidth={2.4} className="shrink-0 text-accent" aria-hidden />
      )}
    </Link>
  )
}

function ChapterView({ chapterNum }: { chapterNum: number }) {
  const online = useOnline()
  const { settings } = useSettings()
  const [chapter, setChapter] = useState<Chapter | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const { state: progress } = useProgress()
  const { state: dl, manager } = useDownloads()
  const [saving, setSaving] = useState(false)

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

  const header = <BackHeader to="/read" label="Back to chapters" title={adhyayaLabel(chapterNum)} titleLang="sa" subtitle={`Chapter ${chapterNum} of ${TOTAL_CHAPTERS}`} />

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
        <div className="space-y-2" aria-busy="true" aria-label="Loading chapter">
          <Skeleton className="h-56 w-full !rounded-[24px]" />
          <Skeleton className="h-16 w-full !rounded-[18px]" />
          <Skeleton className="h-16 w-full !rounded-[18px]" />
        </div>
      </>
    )
  }

  const p = chapterProgress(progress, chapterNum)
  const textStatus = chapterStatus(dl.available[chapterNum] ?? 0, chapter.verses_count)
  const savedAll = textStatus === 'complete'
  const target = continueTarget(progress)
  const resume = target && target.chapter === chapterNum ? target.verse : progress.last?.chapter === chapterNum ? progress.last.verse : null
  const summary = settings.preferredLanguage === 'hi' && chapter.summary.hi ? chapter.summary.hi : chapter.summary.en

  const saveOffline = async () => {
    setSaving(true)
    try {
      await manager.downloadChapter(chapterNum)
    } finally {
      setSaving(false)
    }
  }
  const busy = saving || (dl.running && dl.chapter === chapterNum)
  const live = dl.progress[chapterNum]

  return (
    <div className="animate-fade-up flex flex-col gap-2">
      {header}
      <section className="flex flex-col gap-2 rounded-[24px] bg-hero px-[18px] py-4 text-on-hero">
        <h2 className="font-deva text-[28px] leading-[1.3]" lang="sa">
          {chapter.name}
        </h2>
        <p className="text-sm font-semibold text-gold-text">
          {chapter.translation} · {chapter.verses_count} verses
        </p>
        <p className="line-clamp-4 text-sm leading-normal text-on-hero-body" lang={settings.preferredLanguage === 'hi' ? 'hi' : 'en'}>
          {summary}
        </p>
        <div role="progressbar" aria-label={`Chapter ${chapterNum} progress`} aria-valuemin={0} aria-valuemax={p.total} aria-valuenow={p.read} className="h-1.5 rounded-[3px] bg-white/25">
          <div className="h-1.5 rounded-[3px] bg-gold" style={{ width: `${p.total ? (p.read / p.total) * 100 : 0}%` }} />
        </div>
        <p className="text-[13px]">
          {p.read} of {p.total} read
        </p>
      </section>

      <button type="button" disabled={savedAll || busy || !online} onClick={() => void saveOffline()} className={`${BTN_OUTLINE} w-full whitespace-nowrap px-3`}>
        {busy ? <Loader2 size={18} className="animate-spin" aria-hidden /> : savedAll ? <Check size={18} aria-hidden /> : <Download size={18} aria-hidden />}
        {savedAll ? 'Saved offline' : busy ? `Saving ${live?.done ?? 0}/${live?.total ?? chapter.verses_count}` : 'Save offline'}
      </button>
      {!online && !savedAll && <p className="px-1 text-sm text-muted">You are offline. Connect to the internet to save this chapter.</p>}
      {dl.error && dl.chapter === null && textStatus !== 'complete' && (
        <p role="alert" className="px-1 text-sm text-danger">
          {dl.error}
        </p>
      )}
      <Link to="/offline" className="min-h-11 self-start px-1 text-sm font-semibold text-accent underline">
        Manage downloads
      </Link>

      <ul className="flex flex-col gap-2" aria-label={`Verses of chapter ${chapterNum}`}>
        {Array.from({ length: chapter.verses_count }, (_, i) => i + 1).map((v) => (
          <li key={v}>
            <VerseRow chapter={chapterNum} verse={v} read={progress.completed[String(chapterNum)]?.includes(v) ?? false} current={resume === v} />
          </li>
        ))}
      </ul>
    </div>
  )
}
