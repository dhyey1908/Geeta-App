import { useGoBack } from '../lib/useGoBack.ts'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, ChevronLeft, Clock, CloudDownload, Search as SearchIcon, X } from 'lucide-react'
import { TOTAL_CHAPTERS, TOTAL_VERSES } from '@shared/constants.ts'
import { SEARCH_LANG_LABEL, chaptersMissingFromIndex, pushSearchHistory, saveSearchHistory, search } from '@shared/search.ts'
import type { SearchLang } from '@shared/search.ts'
import { kv, loadSearchHistory, searchIndex } from '../services/index.ts'
import { useChapters } from '../hooks/useContent.ts'
import { useDebounced, useDownloads, useSearchIndexVersion } from '../hooks/useStore.ts'
import { HighlightText } from '../components/common.tsx'
import { TopicIcon } from '../components/TopicIcon.tsx'
import { Card, Chip, EmptyState, Select, Skeleton, cx } from '../components/ui.tsx'
import { adhyayaLabel } from '@shared/sanskrit.ts'

const LANGS = Object.keys(SEARCH_LANG_LABEL) as SearchLang[]
const FIELD_LABEL = { sa: 'Sanskrit', tr: 'Roman', hi: 'Hindi', gu: 'Gujarati', en: 'English' } as const

export default function SearchPage() {
  const { chapters } = useChapters()
  const { onLinkClick: backLink } = useGoBack('/explore')
  const [query, setQuery] = useState('')
  const [chapter, setChapter] = useState<number | null>(null)
  const [lang, setLang] = useState<SearchLang>('all')
  const [history, setHistory] = useState<string[]>([])
  const debounced = useDebounced(query, 250)
  const indexVersion = useSearchIndexVersion()
  const { state: dl } = useDownloads()

  useEffect(() => {
    void loadSearchHistory(kv).then(setHistory)
  }, [])

  const remember = (q: string) => {
    setHistory((prev) => {
      const next = pushSearchHistory(prev, q)
      void saveSearchHistory(kv, next)
      return next
    })
  }

  const results = useMemo(
    () => search(debounced, searchIndex, chapters, { chapter, lang }),
    // indexVersion makes results refresh as verses are cached/downloaded in the background
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [debounced, chapter, lang, chapters, indexVersion],
  )

  const chapterNames = useMemo(() => new Map(chapters.map((c) => [c.chapter_number, c.name])), [chapters])
  const pending = query.trim() !== debounced.trim()
  const hasQuery = debounced.trim().length > 0
  const total = results.chapters.length + results.topics.length + results.verses.length + (results.reference ? 1 : 0)
  const missing = chaptersMissingFromIndex(searchIndex)
  const covered = TOTAL_CHAPTERS - missing.length

  return (
    <div className="flex flex-col gap-2.5">
      <header className="sticky top-0 z-20 -mx-4 -mt-4 flex items-center gap-1 bg-bg px-1 pb-2 pt-3">
        <Link to="/explore" onClick={backLink} aria-label="Back" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fg hover:bg-surface-alt">
          <ChevronLeft size={22} strokeWidth={2.4} aria-hidden />
        </Link>
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            remember(query)
          }}
          className="mr-3 flex h-12 min-w-0 flex-1 items-center gap-2 rounded-full border-2 border-accent bg-surface pl-3.5 pr-1.5"
        >
          <SearchIcon size={18} strokeWidth={2} className="shrink-0 text-fg" aria-hidden />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search: 2.47, karma, fear…"
            aria-label="Search the Bhagavad Gita"
            className="min-w-0 flex-1 bg-transparent text-[17px] text-fg placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button type="button" aria-label="Clear search" onClick={() => setQuery('')} className="flex h-10 w-10 shrink-0 items-center justify-center text-muted">
              <X size={18} strokeWidth={2} aria-hidden />
            </button>
          )}
        </form>
      </header>

      <div className="flex flex-wrap items-end gap-3">
        <div role="group" aria-label="Language filter" className="flex flex-wrap gap-2">
          {LANGS.map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={lang === l}
              onClick={() => setLang(l)}
              className={cx('h-11 rounded-full border px-4 text-sm font-semibold', lang === l ? 'border-accent bg-accent text-on-accent' : 'border-line bg-surface text-fg')}
            >
              {SEARCH_LANG_LABEL[l]}
            </button>
          ))}
        </div>
        <Select label="Chapter" value={chapter ? String(chapter) : ''} onChange={(v) => setChapter(v ? Number(v) : null)} className="w-44">
          <option value="">All chapters</option>
          {Array.from({ length: TOTAL_CHAPTERS }, (_, i) => (
            <option key={i} value={i + 1}>
              {adhyayaLabel(i + 1)}
            </option>
          ))}
        </Select>
      </div>

      {missing.length > 0 && (
        <Card className="flex flex-wrap items-center justify-between gap-3 bg-accent-soft text-sm">
          <span>
            {dl.running ? (
              <>
                Getting ready to search every verse: <strong>{searchIndex.size()}</strong> of {TOTAL_VERSES} verses are on this device so far. Results improve as this fills in.
              </>
            ) : (
              <>
                Verse search covers <strong>{searchIndex.size()}</strong> of {TOTAL_VERSES} verses on this device ({covered} of {TOTAL_CHAPTERS} chapters fully). It fills in by itself when you are online. Chapter names, references and topics are always searchable.
              </>
            )}
          </span>
          {!dl.running && (
            <Link to="/offline" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-accent">
              <CloudDownload size={16} aria-hidden /> Download now
            </Link>
          )}
        </Card>
      )}

      {!hasQuery ? (
        history.length > 0 ? (
          <section aria-labelledby="recent-heading">
            <div className="mb-2 flex items-center justify-between">
              <h2 id="recent-heading" className="flex items-center gap-1.5 text-sm font-bold text-muted">
                <Clock size={14} aria-hidden /> Recent searches
              </h2>
              <button
                type="button"
                className="min-h-11 text-sm font-semibold text-accent"
                onClick={() => {
                  setHistory([])
                  void saveSearchHistory(kv, [])
                }}
              >
                Clear
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {history.map((h) => (
                <Chip key={h} onClick={() => setQuery(h)}>
                  {h}
                </Chip>
              ))}
            </div>
          </section>
        ) : (
          <EmptyState icon={SearchIcon} title="Search the Gita" description="Try a chapter name, a verse like 2.47, a Sanskrit word, an English meaning, or a theme such as anger or peace." />
        )
      ) : pending ? (
        <div className="space-y-3" aria-busy="true" aria-label="Searching">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : total === 0 ? (
        <EmptyState icon={SearchIcon} title="No results" description={`Nothing matched “${debounced}”. Check the spelling, change the filters${missing.length ? ', or download more chapters to widen verse search' : ''}.`} />
      ) : (
        <div className="space-y-5" aria-live="polite">
          {results.reference && (
            <Link
              to={`/verse/${results.reference.chapter}/${results.reference.verse}`}
              onClick={() => remember(debounced)}
              className="flex min-h-14 items-center justify-between rounded-2xl border border-accent bg-accent-soft px-4 font-semibold text-accent"
            >
              <span>
                Go to verse {results.reference.chapter}.{results.reference.verse}
              </span>
              <ArrowRight size={18} aria-hidden />
            </Link>
          )}

          {results.chapters.length > 0 && (
            <section aria-labelledby="res-chapters">
              <h2 id="res-chapters" className="mb-2 text-sm font-bold text-muted">
                Chapters
              </h2>
              <div className="space-y-2">
                {results.chapters.map(({ chapter: c }) => (
                  <Link key={c.chapter_number} to={`/chapter/${c.chapter_number}`} onClick={() => remember(debounced)} className="flex min-h-14 items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-2 hover:border-accent">
                    <BookOpen size={18} className="shrink-0 text-accent" aria-hidden />
                    <span className="min-w-0">
                      <span className="block font-semibold">
                        <HighlightText text={`${c.chapter_number}. ${c.name}`} tokens={results.tokens} />
                      </span>
                      <span className="block truncate text-xs text-muted">
                        <HighlightText text={`${c.translation} · ${c.meaning.en}`} tokens={results.tokens} />
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {results.topics.length > 0 && (
            <section aria-labelledby="res-topics">
              <h2 id="res-topics" className="mb-2 text-sm font-bold text-muted">
                Life topics
              </h2>
              <div className="flex flex-wrap gap-2">
                {results.topics.map(({ topic }) => (
                  <Link key={topic.id} to={`/explore/${topic.id}`} onClick={() => remember(debounced)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-sm font-semibold hover:border-accent">
                    <TopicIcon name={topic.icon} size={16} className="text-accent" />
                    {topic.title} · {topic.titleHi}
                  </Link>
                ))}
              </div>
            </section>
          )}

          {results.verses.length > 0 && (
            <section aria-labelledby="res-verses">
              <h2 id="res-verses" className="mb-2 text-sm text-muted">
                {results.verses.length}
                {results.truncated ? '+' : ''} {results.verses.length === 1 && !results.truncated ? 'verse' : 'verses'} found
              </h2>
              <div className="flex flex-col gap-2.5">
                {results.verses.map((hit) => (
                  <Link key={`${hit.chapter}.${hit.verse}`} to={`/verse/${hit.chapter}/${hit.verse}`} onClick={() => remember(debounced)} className="flex flex-col gap-1 rounded-[18px] border border-line bg-surface px-4 py-3">
                    <span className="flex items-center justify-between gap-2 text-sm font-bold text-accent">
                      <span className="min-w-0 truncate">
                        {hit.chapter}.{hit.verse}
                        {chapterNames.get(hit.chapter) ? <span className="font-deva"> · {chapterNames.get(hit.chapter)}</span> : null}
                      </span>
                      <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold text-streak">{FIELD_LABEL[hit.field]}</span>
                    </span>
                    <span className="line-clamp-2 font-deva text-[17px] leading-[1.6] text-fg" lang="sa">
                      <HighlightText text={hit.slok} tokens={results.tokens} />
                    </span>
                    {hit.field !== 'sa' && (
                      <span className="text-[15px] leading-normal text-muted">
                        <HighlightText text={hit.snippet} tokens={results.tokens} />
                      </span>
                    )}
                  </Link>
                ))}
              </div>
              {results.truncated && <p className="mt-3 text-center text-xs text-muted">Showing the best 100 matches. Narrow the search with a filter.</p>}
            </section>
          )}
        </div>
      )}
      <span className="sr-only" aria-live="polite">
        {hasQuery && !pending ? `${total} ${total === 1 ? 'result' : 'results'}` : ''}
      </span>
    </div>
  )
}
