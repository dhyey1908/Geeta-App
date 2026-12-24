import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import type { Chapter } from '@shared/types.ts'
import { CHAPTER_VERSE_COUNTS } from '@shared/constants.ts'
import { chapterProgress } from '@shared/progress.ts'
import { devanagariNumber } from '@shared/sanskrit.ts'
import { useChapters } from '../hooks/useContent.ts'
import { useProgress } from '../hooks/useStore.ts'
import { parseGoTo } from '../lib/parseGoTo.ts'
import { ErrorState, Skeleton } from '../components/ui.tsx'
import { ContinueCard } from '../components/ContinueCard.tsx'

function ChapterRow({ chapter }: { chapter: Chapter }) {
  const { state } = useProgress()
  const n = chapter.chapter_number
  const p = chapterProgress(state, n)
  const started = p.read > 0
  return (
    <Link to={`/chapter/${n}`} className="flex min-h-[76px] items-center gap-3.5 rounded-[18px] border border-line bg-surface px-3.5 py-2">
      <span aria-hidden className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] font-deva text-xl font-bold ${started ? 'bg-gold text-on-gold' : 'bg-surface-alt text-accent'}`}>
        {devanagariNumber(n)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col leading-snug">
        <span className="font-deva text-[17px] font-semibold" lang="sa">
          <span className="sr-only">Chapter {n}: </span>
          {chapter.name}
        </span>
        <span className="text-[13px] text-muted">
          {chapter.translation} · {CHAPTER_VERSE_COUNTS[n - 1]} verses
        </span>
        <span role="progressbar" aria-label={`Chapter ${n} progress`} aria-valuemin={0} aria-valuemax={p.total} aria-valuenow={p.read} className="mt-1.5 block h-1 rounded-sm bg-line">
          <span className="block h-1 rounded-sm bg-progress" style={{ width: `${p.total ? (p.read / p.total) * 100 : 0}%` }} />
        </span>
      </span>
      <ChevronRight size={18} strokeWidth={2.4} className="shrink-0 text-accent" aria-hidden />
    </Link>
  )
}

export default function ReadPage() {
  const { chapters, loading, error, retry } = useChapters()
  const navigate = useNavigate()
  const [goto, setGoto] = useState('')
  const [bad, setBad] = useState(false)

  const hasLetters = /[^\d\u0966-\u096F.\s:,\-]/u.test(goto)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const ref = parseGoTo(goto)
    if (!ref) return setBad(true)
    setBad(false)
    navigate(ref.verse === null ? `/chapter/${ref.chapter}` : `/verse/${ref.chapter}/${ref.verse}`)
  }

  return (
    <div className="flex flex-col gap-2.5">
      <h1 className="pt-1 text-[28px] font-bold leading-tight">Chapters</h1>
      <ContinueCard hideWhenNew />
      <form onSubmit={submit} className="flex gap-2" role="search" aria-label="Go to a verse">
        <label htmlFor="goto" className="sr-only">
          Go to verse
        </label>
        <input
          id="goto"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={goto}
          onChange={(e) => {
            setGoto(e.target.value)
            setBad(false)
          }}
          aria-invalid={bad || hasLetters}
          aria-describedby={bad || hasLetters ? 'goto-error' : undefined}
          placeholder="Go to verse, e.g. 2.47"
          className="box-border h-12 min-w-0 flex-1 rounded-[14px] border border-outline bg-surface px-3.5 text-base text-fg placeholder:text-muted"
        />
        <button type="submit" className="h-12 w-16 rounded-[14px] bg-accent font-bold text-on-accent">
          Go
        </button>
      </form>
      {(bad || hasLetters) && (
        <p id="goto-error" role="alert" className="-mt-1 px-1 text-sm text-danger">
          {hasLetters ? 'Use numbers only: chapter, a dot, then verse, like 2.47. To look up words, use Search.' : 'Type a chapter and verse with a dot, like 2.47.'}
        </p>
      )}

      <div className="mt-1 flex flex-col gap-2">
        {loading ? (
          Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-[76px] w-full !rounded-[18px]" />)
        ) : error ? (
          <ErrorState message={error} onRetry={retry} offline />
        ) : (
          chapters.map((c) => <ChapterRow key={c.chapter_number} chapter={c} />)
        )}
      </div>
    </div>
  )
}
