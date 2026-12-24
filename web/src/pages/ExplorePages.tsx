import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Info, Play, Search } from 'lucide-react'
import { TOPICS, TOPIC_NOTE_LABEL, getTopic } from '@shared/topics.ts'
import type { TopicVerse } from '@shared/topics.ts'
import { shlokaLines } from '@shared/text.ts'
import { audioController } from '../lib/audioController.ts'
import { useMeaning } from '../hooks/useMeaning.ts'
import { useVerse } from '../hooks/useContent.ts'
import { BookmarkButton, ShareButton } from '../components/common.tsx'
import { BackHeader, ErrorState, Skeleton, cx } from '../components/ui.tsx'
import NotFoundPage from './NotFoundPage.tsx'

/** Tile colours rotate: gold, dark amber, surface. */
const SKINS = ['bg-gold text-on-gold', 'bg-accent-soft text-accent', 'border border-line bg-surface text-fg']

export function ExplorePage() {
  return (
    <div className="flex flex-col gap-3">
      <header className="flex flex-col gap-3 pt-1">
        <h1 className="text-[26px] font-bold leading-tight">How do you feel today?</h1>
        <Link to="/search" className="flex h-12 items-center gap-2.5 rounded-full border border-outline bg-surface px-4 text-muted">
          <Search size={20} strokeWidth={2} aria-hidden /> Search all 700 verses
        </Link>
      </header>
      <ul className="grid grid-cols-2 gap-2.5">
        {TOPICS.map((t, i) => (
          <li key={t.id}>
            <Link to={`/explore/${t.id}`} className={cx('flex h-[84px] flex-col justify-center rounded-[20px] px-4 leading-snug', SKINS[i % 3])}>
              <span className="font-deva text-[22px]" lang="hi">
                {t.titleHi}
              </span>
              <span className="truncate text-sm font-semibold">{t.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function TopicVerseCard({ item, index, topicRefs, texts, onText }: { item: TopicVerse; index: number; topicRefs: readonly string[]; texts: readonly string[]; onText: (i: number, text: string) => void }) {
  const navigate = useNavigate()
  const { verse, loading, error, retry } = useVerse(item.chapter, item.verse)
  const meaning = useMeaning(verse)
  const ref = `${item.chapter}.${item.verse}`
  // Verses the source explains together share one text. The first card carries it; later ones point to it.
  useEffect(() => onText(index, meaning.text), [onText, index, meaning.text])
  const firstIdx = meaning.text ? texts.findIndex((t) => t === meaning.text) : -1
  const sharedWith = firstIdx !== -1 && firstIdx < index ? topicRefs[firstIdx] : null
  // The first card of a group that shares one explanation is labelled with the whole range, e.g. "Verses 2.62 – 2.63".
  let lastIdx = index
  while (meaning.text && !sharedWith && texts[lastIdx + 1] === meaning.text) lastIdx++
  const label = lastIdx > index ? `Verses ${ref} – ${topicRefs[lastIdx]}` : `Verse ${ref}`
  const lines = verse ? shlokaLines(verse.slok) : []
  const listen = () => {
    void audioController.play(item.chapter, item.verse)
    navigate(`/player/${item.chapter}/${item.verse}`)
  }

  return (
    <article className="animate-fade-up flex flex-col gap-2 rounded-[18px] border border-line bg-surface px-4 py-3.5">
      <div className="flex items-center justify-between text-sm font-bold text-accent">
        <span>{label}</span>
        <div className="-my-2 -mr-2 flex items-center">
          <BookmarkButton chapter={item.chapter} verse={item.verse} slok={verse?.slok} />
          <ShareButton chapter={item.chapter} verse={item.verse} />
          <button type="button" aria-label={`Listen to verse ${ref}`} onClick={listen} className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-soft text-accent">
            <Play size={16} fill="currentColor" strokeWidth={0} aria-hidden />
          </button>
        </div>
      </div>
      {loading && !verse ? (
        <div className="space-y-2" aria-busy="true" aria-label="Loading verse">
          <Skeleton className="h-5 w-5/6" />
          <Skeleton className="h-4 w-full" />
        </div>
      ) : error || !verse ? (
        <ErrorState message={error ?? 'Could not load this verse.'} onRetry={retry} offline={/offline/i.test(error ?? '')} />
      ) : (
        <Link to={`/verse/${item.chapter}/${item.verse}`} className="flex flex-col gap-1.5 text-fg">
          <span className="font-deva text-lg leading-[1.6]" lang="sa">
            {lines.slice(0, 2).map((l, i) => (
              <span key={i} className="block">
                {l}
                {i === 1 && lines.length > 2 ? ' ···' : ''}
              </span>
            ))}
          </span>
          {sharedWith && <span className="text-[15px] text-muted">Explained together with verse {sharedWith}: the meaning above is for both verses.</span>}
          {meaning.text && !sharedWith && (
            <span className="line-clamp-3 text-[15px] leading-[1.55] text-muted" lang={meaning.lang}>
              {meaning.text}
            </span>
          )}
        </Link>
      )}
      <p className="rounded-xl bg-accent-soft px-3 py-2 text-sm">
        <span className="mb-0.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-accent">
          <Info size={12} aria-hidden /> {TOPIC_NOTE_LABEL}
        </span>
        {item.note}
      </p>
    </article>
  )
}

export function TopicPage() {
  const { topicId } = useParams()
  const topic = topicId ? getTopic(topicId) : undefined
  if (!topic) return <NotFoundPage />
  return <TopicView topic={topic} />
}

function TopicView({ topic }: { topic: NonNullable<ReturnType<typeof getTopic>> }) {
  const [texts, setTexts] = useState<string[]>([])
  const onText = useCallback((i: number, text: string) => setTexts((prev) => (prev[i] === text ? prev : Object.assign([...prev], { [i]: text }))), [])
  const refs = topic.verses.map((v) => `${v.chapter}.${v.verse}`)
  return (
    <div className="flex flex-col gap-3">
      <BackHeader to="/explore" label="All topics" title={topic.title} subtitle="Life topic" />
      <section className="rounded-[24px] bg-hero px-5 py-4 text-on-hero">
        <h2 className="font-deva text-[34px] leading-[1.35]" lang="hi">
          {topic.titleHi}
        </h2>
        <p className="text-[15px] text-gold-text">{topic.summary}</p>
      </section>
      {topic.verses.map((item, i) => (
        <TopicVerseCard key={`${item.chapter}.${item.verse}`} item={item} index={i} topicRefs={refs} texts={texts} onText={onText} />
      ))}
      <p className="px-1 text-xs text-muted">
        Verses were chosen by hand from the text of the Gita. The reflections are brief editorial notes to help you apply the verse; they are not scripture or translation.
      </p>
    </div>
  )
}
