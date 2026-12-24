import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Bookmark, ChevronDown, ChevronLeft, ChevronRight, RefreshCw, Share2 } from 'lucide-react'
import { CHAPTER_VERSE_COUNTS, TOTAL_CHAPTERS, isValidVerseRef, verseCount } from '@shared/constants.ts'
import { TRANSLATION_LANGUAGES } from '@shared/settings.ts'
import type { TranslationLanguage } from '@shared/types.ts'
import { MACHINE_TRANSLATION_LABEL } from '@shared/gujarati.ts'
import { primaryTranslation } from '@shared/verseContent.ts'
import { devanagariNumber } from '@shared/sanskrit.ts'
import { bindClosing, shlokaLines, stripClosingMarker } from '@shared/text.ts'
import { useChapters, useGujarati, useVerse } from '../hooks/useContent.ts'
import { useBookmarks, useOnline, useProgress, useSettings } from '../hooks/useStore.ts'
import { useVerseAudio } from '../hooks/useVerseAudio.ts'
import { useApp } from '../context/AppContext.tsx'
import { CommentarySection } from '../components/VerseParts.tsx'
import { VerseNotes } from '../components/Notes.tsx'
import { AudioFailureCard, PlayerDock } from '../components/PlayerDock.tsx'
import { ShlokaText } from '../components/ShlokaText.tsx'
import { useGoBack } from '../lib/useGoBack.ts'
import { audioController } from '../lib/audioController.ts'
import { OtherVerseMiniPlayer } from '../components/MiniPlayer.tsx'
import { Button, ErrorState, Segmented, Skeleton, cx } from '../components/ui.tsx'
import NotFoundPage from './NotFoundPage.tsx'

function neighbour(chapter: number, verse: number, dir: 1 | -1): { chapter: number; verse: number } | null {
  const next = verse + dir
  if (next >= 1 && next <= verseCount(chapter)) return { chapter, verse: next }
  const nextChapter = chapter + dir
  if (nextChapter < 1 || nextChapter > TOTAL_CHAPTERS) return null
  return { chapter: nextChapter, verse: dir === 1 ? 1 : CHAPTER_VERSE_COUNTS[nextChapter - 1] }
}

const LANG_LABEL: Record<TranslationLanguage, string> = { hi: 'हिन्दी', gu: 'ગુજરાતી', en: 'English' }

export default function VersePage() {
  const params = useParams()
  const chapter = Number(params.chapterNumber)
  const verse = Number(params.verseNumber)
  if (!isValidVerseRef(chapter, verse)) return <NotFoundPage chapter={chapter} verse={verse} />
  return <VerseView chapter={chapter} verseNum={verse} />
}

/** A full-width row that opens something: white, 52 px high, radius 16, as in the design. */
function Row({ children, icon, expanded, onClick, controls }: { children: string; icon: React.ReactNode; expanded?: boolean; onClick: () => void; controls?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={expanded}
      aria-controls={controls}
      className="flex min-h-[52px] w-full items-center justify-between rounded-2xl border border-line bg-surface px-4 text-left text-base font-semibold"
    >
      {children}
      {icon}
    </button>
  )
}

function VerseView({ chapter, verseNum }: { chapter: number; verseNum: number }) {
  const navigate = useNavigate()
  const { verse, loading, error, retry } = useVerse(chapter, verseNum)
  const { chapters } = useChapters()
  const online = useOnline()
  const pb = useSyncExternalStore(audioController.subscribe, audioController.getState)
  // While another shloka is heard, its bar replaces this verse's dock so only one bar sits above the buttons.
  const otherPlaying = pb.chapter !== null && pb.status !== 'idle' && !(pb.chapter === chapter && pb.verse === verseNum)
  const { settings, update } = useSettings()
  const progress = useProgress()
  const bookmarks = useBookmarks()
  const { openShare } = useApp()
  const gu = useGujarati(verse, settings.visibleTranslations.gu)
  const read = progress.isRead(chapter, verseNum)
  const saved = bookmarks.isBookmarked(chapter, verseNum)
  const prev = neighbour(chapter, verseNum, -1)
  const next = neighbour(chapter, verseNum, 1)
  const total = verseCount(chapter)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const [commentaryOpen, setCommentaryOpen] = useState(false)

  const langs = TRANSLATION_LANGUAGES.filter((l) => settings.visibleTranslations[l])
  const [picked, setPicked] = useState<TranslationLanguage | null>(null)
  const lang: TranslationLanguage = picked && langs.includes(picked) ? picked : (langs.includes(settings.preferredLanguage) ? settings.preferredLanguage : langs[0] ?? 'hi')

  // Moving between shlokas replaces the entry, so Back still returns to where the reader came from.
  const goto = (ref: { chapter: number; verse: number } | null) => ref && navigate(`/verse/${ref.chapter}/${ref.verse}`, { replace: true })
  const { goBack } = useGoBack(`/chapter/${chapter}`)
  const audio = useVerseAudio(chapter, verseNum, verse, gu.state.status === 'ready' ? gu.state.text : null, goto)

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
      if (e.key === 'ArrowLeft' && prev) audio.step(prev)
      if (e.key === 'ArrowRight' && next) audio.step(next)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  const big = settings.sanskritFontSize === 'lg' || settings.sanskritFontSize === 'xl'
  const toggleSize = () => update(big ? { sanskritFontSize: 'base', translationFontSize: 'base' } : { sanskritFontSize: 'lg', translationFontSize: 'lg' })
  const chapterName = chapters.find((c) => c.chapter_number === chapter)?.name

  const entry = verse && lang !== 'gu' ? primaryTranslation(verse, lang) : null
  // A few verses have no English at all; the Hindi is shown with a note instead of an empty meaning.
  const hindiInstead = verse && lang === 'en' && !entry ? primaryTranslation(verse, 'hi') : null
  const guState = gu.state
  const lines = verse ? shlokaLines(verse.slok, devanagariNumber(verseNum)) : []

  return (
    <div
      className="pb-64"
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
        if (Math.abs(dx) > 70 && Math.abs(dy) < 40) audio.step(dx < 0 ? next : prev)
      }}
    >
      <div className="sticky top-0 z-20 -mx-4 -mt-4 bg-bg px-2 pb-1.5 pt-2.5">
        <header className="flex items-center gap-2">
          <button type="button" aria-label={`Back to chapter ${chapter}`} onClick={goBack} className="flex h-11 w-11 items-center justify-center rounded-full text-fg hover:bg-surface-alt">
            <ChevronLeft size={22} strokeWidth={2.4} aria-hidden />
          </button>
          <button type="button" aria-label={prev ? `Previous shloka, ${prev.chapter}.${prev.verse}` : 'No previous shloka'} disabled={!prev} onClick={() => audio.step(prev)} className="flex h-11 w-10 shrink-0 items-center justify-center rounded-full bg-surface-alt text-accent disabled:opacity-30">
            <ChevronLeft size={20} strokeWidth={2.6} aria-hidden />
          </button>
          <div className="min-w-0 flex-1 text-center leading-tight">
            <h1 className="truncate font-deva text-[17px] font-bold">{chapterName ?? `Chapter ${chapter}`}</h1>
            <p className="whitespace-nowrap text-[12px] text-muted">
              Ch. {chapter} · Verse {verseNum} of {total}
            </p>
          </div>
          <button type="button" aria-label={next ? `Next shloka, ${next.chapter}.${next.verse}` : 'No next shloka'} disabled={!next} onClick={() => audio.step(next)} className="flex h-11 w-10 shrink-0 items-center justify-center rounded-full bg-surface-alt text-accent disabled:opacity-30">
            <ChevronRight size={20} strokeWidth={2.6} aria-hidden />
          </button>
          <button type="button" onClick={toggleSize} aria-pressed={big} aria-label="Change text size" className="flex h-11 w-11 items-center justify-center rounded-full text-lg font-bold text-fg hover:bg-surface-alt">
            Aa
          </button>
        </header>
        <div role="progressbar" aria-label="Chapter progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={verseNum} className="mx-2 mt-1 h-1 rounded-sm bg-line">
          <div className="h-1 rounded-sm bg-progress" style={{ width: `${(verseNum / total) * 100}%` }} />
        </div>
      </div>

      {loading && !verse ? (
        <div className="mt-3.5 space-y-3.5" aria-busy="true" aria-label="Loading verse">
          <Skeleton className="h-52 w-full !rounded-[24px]" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : error || !verse ? (
        <div className="mt-3.5 rounded-[18px] border border-line bg-surface">
          <ErrorState message={error ?? 'Verse not found.'} onRetry={retry} offline={/offline/i.test(error ?? '')} />
        </div>
      ) : (
        <div key={`${chapter}.${verseNum}`} className="animate-fade-up mt-3.5 flex flex-col gap-3.5">
          <section aria-label="Shloka" className="rounded-[24px] bg-hero px-3 py-[22px] text-center font-deva leading-[1.75] text-on-hero">
            <ShlokaText lines={lines} size={big ? 28 : 24} />
            {settings.showTransliteration && verse.transliteration && (
              <p className="mx-2 mt-3.5 whitespace-pre-line break-words border-t border-white/15 pt-3.5 font-sans text-[13px] italic leading-[1.5] text-on-hero-body" lang="sa-Latn">
                {bindClosing(stripClosingMarker(verse.transliteration))}
              </p>
            )}
          </section>

          <AudioFailureCard audio={audio} />

          {langs.length > 1 && <Segmented<TranslationLanguage> label="Meaning language" value={lang} onChange={setPicked} options={langs.map((l) => ({ value: l, label: LANG_LABEL[l] }))} />}

          <div className="flex flex-col gap-1.5">
            {entry?.range && <span className="self-start rounded-full bg-surface-alt px-2.5 py-0.5 text-xs font-semibold text-muted">Verses {entry.range}</span>}
            {lang === 'gu' ? (
              <>
                {guState.status === 'loading' && (
                  <div className="space-y-2" aria-busy="true" aria-label="Translating to Gujarati">
                    <Skeleton className="h-5 w-11/12" />
                    <Skeleton className="h-5 w-2/3" />
                  </div>
                )}
                {guState.status === 'ready' && (
                  <p className="lang-gu leading-[1.65]" lang="gu" style={{ fontSize: big ? 21 : 18 }}>
                    {guState.text}
                  </p>
                )}
                {guState.status === 'error' && (
                  <div className="flex flex-wrap items-center gap-3" role="status">
                    <p className="min-w-0 flex-1 text-sm text-muted">{online ? guState.message : 'Gujarati needs the internet the first time you open a verse. Connect, then tap Retry.'}</p>
                    <Button variant="secondary" icon={RefreshCw} onClick={gu.retry}>
                      Retry
                    </Button>
                  </div>
                )}
                {guState.status === 'idle' && <p className="text-sm text-muted">Gujarati translation is turned off in Settings.</p>}
                {guState.status === 'ready' && <p className="text-xs text-muted">{MACHINE_TRANSLATION_LABEL}</p>}
              </>
            ) : (
              <>
                <p className={cx('leading-[1.65]', (lang === 'hi' || hindiInstead) && 'lang-hi')} lang={hindiInstead ? 'hi' : lang} style={{ fontSize: big ? 21 : 18 }}>
                  {entry?.text ?? hindiInstead?.text ?? (lang === 'hi' ? 'अनुवाद उपलब्ध नहीं है।' : 'Translation not available.')}
                </p>
                {hindiInstead && <p className="text-xs text-muted">No English translation exists for this verse in our source, so the Hindi is shown.</p>}
              </>
            )}
          </div>

          <Row icon={<ChevronDown size={18} strokeWidth={2.4} className={cx('transition-transform', commentaryOpen && 'rotate-180')} aria-hidden />} expanded={commentaryOpen} controls="commentary-panel" onClick={() => setCommentaryOpen((o) => !o)}>
            Commentary
          </Row>
          {commentaryOpen && (
            <div id="commentary-panel">
              <CommentarySection key={`c-${chapter}.${verseNum}`} verse={verse} defaultAuthor={settings.commentaryAuthor} bare />
            </div>
          )}

          <VerseNotes chapter={chapter} verse={verseNum} />

          {read && (
            <p className="flex items-center justify-between gap-2 text-sm text-success">
              <span className="font-semibold">Marked as read</span>
              <button type="button" onClick={() => progress.unmarkRead(chapter, verseNum)} className="min-h-11 px-2 font-semibold text-accent underline">
                Undo
              </button>
            </p>
          )}

          <nav aria-label="Neighbouring shlokas" className="grid grid-cols-2 gap-2">
            <button type="button" disabled={!prev} onClick={() => audio.step(prev)} className="min-h-11 rounded-full border border-outline bg-surface px-4 text-sm font-semibold disabled:pointer-events-none disabled:opacity-40">
              ← {prev ? `${prev.chapter}.${prev.verse}` : 'Start'}
            </button>
            <button type="button" disabled={!next} onClick={() => audio.step(next)} className="min-h-11 rounded-full border border-outline bg-surface px-4 text-sm font-semibold disabled:pointer-events-none disabled:opacity-40">
              {next ? `${next.chapter}.${next.verse}` : 'End'} →
            </button>
          </nav>
        </div>
      )}

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto flex w-full max-w-[480px] flex-col">
        <div className="pointer-events-auto">
          <OtherVerseMiniPlayer chapter={chapter} verse={verseNum} />
          {!otherPlaying && <PlayerDock audio={audio} />}
        </div>
        <nav aria-label="Verse actions" className="pointer-events-auto flex items-center gap-2 border-t border-line bg-surface px-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-2.5">
          <button
            type="button"
            aria-pressed={saved}
            onClick={() => bookmarks.toggle({ chapter, verse: verseNum, slok: verse?.slok })}
            className={cx('flex h-14 w-16 flex-col items-center justify-center text-xs font-semibold', saved ? 'text-accent' : 'text-muted')}
          >
            <Bookmark size={22} strokeWidth={2} strokeLinejoin="round" fill={saved ? 'currentColor' : 'none'} aria-hidden />
            {saved ? 'Saved' : 'Save'}
          </button>
          <button type="button" onClick={() => openShare({ chapter, verse: verseNum })} className="flex h-14 w-16 flex-col items-center justify-center text-xs font-semibold text-muted">
            <Share2 size={22} strokeWidth={2} aria-hidden />
            Share
          </button>
          <button
            type="button"
            onClick={() => {
              if (!read) progress.markRead(chapter, verseNum)
              else if (next) audio.step(next)
              else navigate('/read')
            }}
            className={cx('h-14 flex-1 rounded-full text-[17px] font-bold', read ? 'bg-success text-bg' : 'bg-accent text-on-accent')}
          >
            {read ? (next ? 'Next shloka' : 'Back to chapters') : 'Mark as read'}
          </button>
        </nav>
      </div>
    </div>
  )
}
