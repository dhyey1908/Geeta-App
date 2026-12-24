import { useState, useSyncExternalStore } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Check, Headphones, Play } from 'lucide-react'
import type { Chapter } from '@shared/types.ts'
import { CHAPTER_VERSE_COUNTS, TOTAL_CHAPTERS } from '@shared/constants.ts'
import { adhyayaLabel, devanagariNumber } from '@shared/sanskrit.ts'
import { useChapters } from '../hooks/useContent.ts'
import { useAllChapterAudio } from '../hooks/useChapterAudio.ts'
import { audioController } from '../lib/audioController.ts'
import { offlineAudioSupported } from '../lib/audioLibrary.ts'
import { ChapterListen } from '../components/ChapterListen.tsx'
import { BackHeader, ErrorState, Skeleton, cx } from '../components/ui.tsx'
import NotFoundPage from './NotFoundPage.tsx'

function ListenRow({ chapter, saved }: { chapter: Chapter; saved: boolean }) {
  const pb = useSyncExternalStore(audioController.subscribe, audioController.getState)
  const n = chapter.chapter_number
  const heard = pb.chapter === n && pb.chapterMode && pb.status !== 'idle'
  return (
    <Link
      to={`/listen/${n}`}
      className={cx('flex min-h-[76px] items-center gap-3.5 rounded-[18px] border px-3.5 py-2', heard ? 'border-accent bg-accent-soft' : 'border-line bg-surface')}
    >
      <span aria-hidden className={cx('flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] font-deva text-xl font-bold', heard ? 'bg-gold text-on-gold' : 'bg-surface-alt text-accent')}>
        {devanagariNumber(n)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col leading-snug">
        <span className="font-deva text-[17px] font-semibold" lang="sa">
          <span className="sr-only">Adhyay {n}: </span>
          {chapter.name}
        </span>
        <span className="text-[13px] text-muted">
          {chapter.translation} · {CHAPTER_VERSE_COUNTS[n - 1]} shlokas
        </span>
        {(heard || saved) && (
          <span className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-accent">
            {heard ? 'Playing now' : (<><Check size={12} strokeWidth={2.6} aria-hidden /> Saved offline</>)}
          </span>
        )}
      </span>
      <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent">
        <Play size={16} fill="currentColor" strokeWidth={0} />
      </span>
    </Link>
  )
}

/** The Listen tab: every adhyay as one recording, played from the first shloka to the last. */
export function ListenIndexPage() {
  const { chapters, loading, error, retry } = useChapters()
  const audio = useAllChapterAudio()
  return (
    <div className="flex flex-col gap-2.5">
      <h1 className="pt-1 text-[28px] font-bold leading-tight">Listen</h1>
      <p className="-mt-1 px-0.5 text-sm text-muted">Choose an adhyay and hear it from the first shloka to the last.</p>
      <div className="mt-1 flex flex-col gap-2">
        {loading ? (
          Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-[76px] w-full !rounded-[18px]" />)
        ) : error ? (
          <ErrorState message={error} onRetry={retry} offline />
        ) : (
          chapters.map((c) => <ListenRow key={c.chapter_number} chapter={c} saved={offlineAudioSupported && audio.saved[c.chapter_number - 1] >= CHAPTER_VERSE_COUNTS[c.chapter_number - 1]} />)
        )}
      </div>
    </div>
  )
}

export function ListenChapterPage() {
  const params = useParams()
  const chapterNum = Number(params.chapterNumber)
  if (!Number.isInteger(chapterNum) || chapterNum < 1 || chapterNum > TOTAL_CHAPTERS) return <NotFoundPage chapter={chapterNum} />
  return <ListenChapterView key={chapterNum} chapterNum={chapterNum} />
}

function ListenChapterView({ chapterNum }: { chapterNum: number }) {
  const { chapters } = useChapters()
  const pb = useSyncExternalStore(audioController.subscribe, audioController.getState)
  const total = CHAPTER_VERSE_COUNTS[chapterNum - 1]
  // Coming back while this adhyay is still playing picks up at the shloka being heard.
  const resumed = pb.chapter === chapterNum && pb.verse !== null && pb.status !== 'idle'
  const [current, setCurrent] = useState(() => (resumed ? (pb.verse as number) : 1))
  const chapter = chapters.find((c) => c.chapter_number === chapterNum)
  const heard = resumed ? pb.verse : null

  const jump = (verse: number) => {
    setCurrent(verse)
    void audioController.play(chapterNum, verse, { chapterMode: true })
  }

  return (
    <div className="animate-fade-up flex flex-col gap-2.5">
      <BackHeader to="/listen" label="Back to Listen" title={adhyayaLabel(chapterNum)} titleLang="sa" subtitle={chapter ? chapter.translation : `Adhyay ${chapterNum} of ${TOTAL_CHAPTERS}`} />
      <ChapterListen chapter={chapterNum} total={total} current={current} onCurrent={setCurrent} />

      <h2 className="flex items-center gap-1.5 px-1 pt-1 text-base font-bold">
        <Headphones size={18} className="text-accent" aria-hidden /> Play from a shloka
      </h2>
      <ul className="flex flex-col gap-2" aria-label={`Shlokas of adhyay ${chapterNum}`}>
        {Array.from({ length: total }, (_, i) => i + 1).map((v) => (
          <li key={v}>
            <button
              type="button"
              onClick={() => jump(v)}
              aria-current={heard === v ? 'true' : undefined}
              className={cx('flex min-h-14 w-full items-center gap-3 rounded-[18px] border px-4 text-left', heard === v ? 'border-accent bg-accent-soft' : 'border-line bg-surface')}
            >
              <span className="min-w-0 flex-1 text-[17px] font-semibold">
                Shloka <span className="font-bold text-accent">{v}</span>
              </span>
              {heard === v ? <span className="shrink-0 rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-on-accent">Playing</span> : <Play size={16} fill="currentColor" strokeWidth={0} className="shrink-0 text-accent" aria-hidden />}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
