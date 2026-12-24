import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Info, Search } from 'lucide-react'
import { TOPICS, TOPIC_NOTE_LABEL, getTopic } from '@shared/topics.ts'
import type { TopicVerse } from '@shared/topics.ts'
import { normalizeText } from '@shared/text.ts'
import { primaryTranslation } from '@shared/verseContent.ts'
import { useGujarati, useVerse } from '../hooks/useContent.ts'
import { useSettings } from '../hooks/useStore.ts'
import { TopicIcon } from '../components/TopicIcon.tsx'
import { BookmarkButton, ShareButton } from '../components/common.tsx'
import { Card, EmptyState, ErrorState, PageHeader, Skeleton } from '../components/ui.tsx'
import NotFoundPage from './NotFoundPage.tsx'

export function ExplorePage() {
  const [query, setQuery] = useState('')
  const topics = useMemo(() => {
    const q = normalizeText(query)
    if (!q) return TOPICS
    return TOPICS.filter((t) => normalizeText(`${t.title} ${t.titleHi} ${t.summary} ${t.keywords.join(' ')}`).includes(q))
  }, [query])

  return (
    <div>
      <PageHeader title="Geeta for every life situation" subtitle="Verses chosen for the questions we all face. Pick a theme to begin." />
      <div className="relative mb-5">
        <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search topics: anger, fear, कर्म…"
          aria-label="Filter topics"
          className="min-h-11 w-full rounded-xl border border-line bg-surface pl-10 pr-3 text-base"
        />
      </div>
      {topics.length === 0 ? (
        <EmptyState icon={Search} title="No matching topics" description="Try a different word, or use Search to look inside the verses." />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {topics.map((t) => (
            <li key={t.id}>
              <Link to={`/explore/${t.id}`} className="flex h-full min-h-28 flex-col items-center justify-center gap-2 rounded-2xl border border-line bg-surface p-3 text-center transition hover:border-accent">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-soft text-accent">
                  <TopicIcon name={t.icon} />
                </span>
                <span className="text-sm font-semibold leading-tight">{t.title}</span>
                <span className="text-xs text-muted">{t.titleHi}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function TopicVerseCard({ item }: { item: TopicVerse }) {
  const { verse, loading, error, retry } = useVerse(item.chapter, item.verse)
  const { settings } = useSettings()
  const gu = useGujarati(verse, settings.preferredLanguage === 'gu')
  let text = ''
  let who = ''
  let lang: 'hi' | 'gu' | 'en' = 'hi'
  if (verse) {
    if (settings.preferredLanguage === 'gu' && gu.state.status === 'ready') {
      text = gu.state.text
      who = 'Gujarati (machine translated)'
      lang = 'gu'
    } else {
      lang = settings.preferredLanguage === 'en' ? 'en' : 'hi'
      text = primaryTranslation(verse, lang)?.text ?? ''
    }
  }

  return (
    <Card className="animate-fade-up">
      <div className="mb-2 flex items-center justify-between gap-2">
        <Link to={`/verse/${item.chapter}/${item.verse}`} className="text-sm font-bold text-accent hover:underline">
          Bhagavad Gita {item.chapter}.{item.verse}
        </Link>
        <div className="-mr-2 flex">
          <BookmarkButton chapter={item.chapter} verse={item.verse} slok={verse?.slok} />
          <ShareButton chapter={item.chapter} verse={item.verse} />
        </div>
      </div>
      {loading && !verse ? (
        <div className="space-y-2" aria-busy="true">
          <Skeleton className="mx-auto h-5 w-5/6" />
          <Skeleton className="h-4 w-full" />
        </div>
      ) : error || !verse ? (
        <ErrorState message={error ?? 'Could not load this verse.'} onRetry={retry} offline={/offline/i.test(error ?? '')} />
      ) : (
        <>
          <p className="sanskrit text-center font-semibold" lang="sa">
            {verse.slok}
          </p>
          {text && (
            <div className="mt-3 border-t border-line pt-3">
              <p className="translation-text text-sm" lang={lang}>
                {text}
              </p>
              {who && <p className="mt-1 text-xs text-muted">— {who}</p>}
            </div>
          )}
        </>
      )}
      <div className="mt-3 rounded-xl bg-accent-soft p-3">
        <p className="mb-0.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-accent">
          <Info size={12} aria-hidden /> {TOPIC_NOTE_LABEL}
        </p>
        <p className="text-sm">{item.note}</p>
      </div>
    </Card>
  )
}

export function TopicPage() {
  const { topicId } = useParams()
  const topic = topicId ? getTopic(topicId) : undefined
  if (!topic) return <NotFoundPage />
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link to="/explore" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent">
        <ArrowLeft size={16} aria-hidden /> All topics
      </Link>
      <div className="flex items-center gap-3">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
          <TopicIcon name={topic.icon} size={28} />
        </span>
        <div>
          <h1 className="font-serif text-2xl font-bold sm:text-3xl">
            {topic.title} · {topic.titleHi}
          </h1>
          <p className="text-sm text-muted">{topic.summary}</p>
        </div>
      </div>
      <div className="space-y-4">
        {topic.verses.map((item) => (
          <TopicVerseCard key={`${item.chapter}.${item.verse}`} item={item} />
        ))}
      </div>
      <p className="flex items-start gap-2 rounded-xl border border-line p-3 text-xs text-muted">
        <ArrowRight size={14} className="mt-0.5 shrink-0" aria-hidden />
        Verses were chosen by hand from the text of the Gita. The reflections above are brief editorial notes to help you apply the verse; they are not scripture or translation.
      </p>
    </div>
  )
}
