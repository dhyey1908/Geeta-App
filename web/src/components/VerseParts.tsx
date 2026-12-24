import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Languages, Play, RefreshCw, Sparkles, Square, Volume2 } from 'lucide-react'
import type { AuthorKey, TranslationLanguage, Verse } from '@shared/types.ts'
import { RECITATION_FAILED_MESSAGE, RECITATION_FALLBACK_NOTE, RECITATION_NOT_SAVED_NOTE, SPEECH_FALLBACK_NOTE, SPEECH_SOURCE_LABEL, SPEECH_SPEED_LABEL, availableSpeechSources, speechText } from '@shared/audio.ts'
import type { RecitationFallback, SpeechSource, SpeechSpeed } from '@shared/audio.ts'
import { LANG_LABEL, LANG_NATIVE_LABEL } from '@shared/authors.ts'
import type { ContentEntry } from '@shared/verseContent.ts'
import { getCommentaryGroups, primaryTranslation } from '@shared/verseContent.ts'
import { MACHINE_TRANSLATION_LABEL } from '@shared/gujarati.ts'
import type { GujaratiState } from '../hooks/useContent.ts'
import { useAudioPlayer } from '../hooks/useAudioPlayer.ts'
import { AUDIO_SOURCE } from '../lib/audioLibrary.ts'
import { AudioControls } from './AudioPlayer.tsx'
import { useSpeech } from '../hooks/useSpeech.ts'
import { audioUrlFor, consumeAutoplay, neighbourVerse, requestAutoplay } from '@shared/player.ts'
import type { VerseRef } from '@shared/player.ts'
import { Button, Card, Segmented, Skeleton, cx } from './ui.tsx'
import { verseRefLabel } from '@shared/sanskrit.ts'
import { bindClosing } from '@shared/text.ts'
import { useOnline } from '../hooks/useStore.ts'

const LANG_CLASS: Record<string, string> = { hi: 'lang-hi', sa: 'lang-sa', gu: 'lang-gu', en: '' }

export function SlokaCard({ verse, showTransliteration }: { verse: Verse; showTransliteration: boolean }) {
  return (
    <Card className="animate-fade-up flex flex-col gap-4 border-l-4 border-l-accent shadow-sm">
      <span className="font-deva text-xs font-medium text-accent">{verseRefLabel(verse.chapter, verse.verse)}</span>
      <p className="sanskrit py-2 text-center" lang="sa">
        {bindClosing(verse.slok)}
      </p>
      {showTransliteration && verse.transliteration && (
        <p className="whitespace-pre-line border-t border-line pt-4 text-center text-xs italic leading-[18px] text-muted">{bindClosing(verse.transliteration)}</p>
      )}
    </Card>
  )
}

export function TranslationCard({ label, sublabel, lang, text, badge }: { label: string; sublabel?: string; lang: string; text: string; badge?: string }) {
  return (
    <Card className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <h3 className="font-sans text-xs font-medium text-accent">{label}</h3>
          {badge && <span className="rounded-full bg-surface-alt px-2 py-0.5 text-[11px] font-medium text-muted">{badge}</span>}
        </div>
        {sublabel && <span className="text-xs text-muted">{sublabel}</span>}
      </div>
      <p className={cx('translation-text text-fg', LANG_CLASS[lang])} lang={lang}>
        {text}
      </p>
    </Card>
  )
}

export function GujaratiCard({ state, onRetry }: { state: GujaratiState; onRetry: () => void }) {
  return (
    <Card className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <h3 className="font-sans text-xs font-medium text-accent">Gujarati</h3>
          <span className="inline-flex items-center gap-1 rounded-full bg-surface-alt px-2 py-0.5 text-[11px] font-medium text-muted">
            <Languages size={12} aria-hidden /> Machine translated
          </span>
        </div>
      </div>
      {state.status === 'loading' && (
        <div className="space-y-2" aria-busy="true" aria-label="Translating to Gujarati">
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      )}
      {state.status === 'ready' && (
        <>
          <p className="translation-text lang-gu text-fg" lang="gu">
            {state.text}
          </p>
          <p className="mt-1 text-xs text-muted">{MACHINE_TRANSLATION_LABEL}</p>
        </>
      )}
      {state.status === 'error' && (
        <div className="flex flex-wrap items-center gap-3" role="status">
          <p className="min-w-0 flex-1 text-sm text-muted">{state.message}</p>
          <Button variant="secondary" icon={RefreshCw} onClick={onRetry}>
            Retry
          </Button>
        </div>
      )}
      {state.status === 'idle' && <p className="text-sm text-muted">Gujarati translation is turned off in Settings.</p>}
    </Card>
  )
}

/**
 * Listen to the verse. Sanskrit streams a recorded chanting; if that is offline or fails, and for
 * Hindi and Gujarati, the browser's speech voices read the text. Only one of them plays at a time.
 */
export function ListenCard({ verse, gujarati, onNavigate }: { verse: Verse; gujarati: GujaratiState; onNavigate?: (ref: VerseRef) => void }) {
  const { state, play, stop, supported } = useSpeech()
  const online = useOnline()
  const player = useAudioPlayer(verse.chapter, verse.verse, onNavigate)
  const [source, setSource] = useState<SpeechSource>('sa')
  const [speed, setSpeed] = useState<SpeechSpeed>('normal')
  const [fallback, setFallback] = useState<RecitationFallback | null>(null)

  const guText = gujarati.status === 'ready' ? gujarati.text : null
  const sources = availableSpeechSources(verse, guText !== null)
  const active: SpeechSource = sources.includes(source) ? source : 'sa'
  const text = speechText(verse, active, guText)
  const recording = active === 'sa' && audioUrlFor(verse.chapter, verse.verse, AUDIO_SOURCE) !== null
  const speaking = state.status === 'speaking'
  const canPlay = supported || recording

  const prev = neighbourVerse(verse.chapter, verse.verse, -1)
  const next = neighbourVerse(verse.chapter, verse.verse, 1)
  // Stepping to another shloka while listening keeps listening on the new one.
  const step = (ref: VerseRef | null) => {
    if (!ref || !onNavigate) return
    if (player.status === 'playing' || player.status === 'loading') requestAutoplay(ref.chapter, ref.verse)
    onNavigate(ref)
  }

  const startRecording = async () => {
    stop()
    setFallback(null)
    const result = await player.play()
    if (result !== 'failed') return
    setFallback(navigator.onLine ? 'unavailable' : 'offline')
    if (text && supported) void play(text, active, speed)
  }
  const startRecordingRef = useRef(startRecording)
  startRecordingRef.current = startRecording

  // Automatic chapter playback arrives here from the previous shloka and starts at once.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (consumeAutoplay(verse.chapter, verse.verse)) void startRecordingRef.current()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [verse.chapter, verse.verse])

  const changeSource = (s: SpeechSource) => {
    stop()
    player.stop()
    setFallback(null)
    setSource(s)
  }
  const changeSpeed = (s: SpeechSpeed) => {
    stop()
    setSpeed(s)
  }

  const note = [speaking && fallback ? RECITATION_FALLBACK_NOTE[fallback] : '', speaking ? state.note : ''].filter(Boolean).join(' ')
  const speechError = state.status === 'error' ? state.message : null
  const error = recording ? null : speechError
  // The recording failed and nothing else is reading the verse: say so, and let the user try again.
  const recordingFailed = recording && fallback !== null && !speaking && player.status !== 'playing' && player.status !== 'loading'
  const notSaved = recording && !online && !player.offlineCopy && !recordingFailed

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1 font-sans text-base font-semibold">
          <Volume2 size={20} strokeWidth={1.75} className="text-accent" aria-hidden /> Listen
        </h2>
        {canPlay && !recording && (
          <button
            type="button"
            disabled={!text}
            aria-label={speaking ? 'Stop playing' : `Read the ${SPEECH_SOURCE_LABEL[active]} text aloud`}
            onClick={() => (speaking ? stop() : void play(text, active, speed))}
            className="inline-flex min-h-11 items-center gap-1 rounded-full bg-accent px-4 text-xs font-medium text-on-accent transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {speaking ? <Square size={16} aria-hidden /> : <Play size={16} aria-hidden />}
            {speaking ? 'Stop' : 'Play'}
          </button>
        )}
      </div>
      {!canPlay ? (
        <p className="text-sm text-muted">This browser cannot read text aloud. Try Chrome, Edge or Safari, or use the mobile app.</p>
      ) : (
        <>
          <Segmented<SpeechSource> label="Listen in" value={active} onChange={changeSource} options={sources.map((s) => ({ value: s, label: SPEECH_SOURCE_LABEL[s] }))} />
          {recording ? (
            <>
              <AudioControls
                player={player}
                chapter={verse.chapter}
                onPlay={() => void startRecording()}
                onPrev={onNavigate && prev ? () => step(prev) : undefined}
                onNext={onNavigate && next ? () => step(next) : undefined}
              />
              {notSaved && <p className="text-xs text-muted">{RECITATION_NOT_SAVED_NOTE}</p>}
              {recordingFailed && fallback && (
                <div role="alert" className="flex flex-col gap-2 rounded-lg bg-surface-alt px-3 py-3">
                  <p className="text-sm text-danger">{RECITATION_FAILED_MESSAGE[fallback]}</p>
                  {speechError && <p className="text-xs text-muted">{speechError}</p>}
                  <button type="button" onClick={() => void startRecording()} className="inline-flex min-h-11 items-center justify-center gap-1 self-start rounded-full bg-accent px-4 text-sm font-medium text-on-accent">
                    <RefreshCw size={16} aria-hidden /> Try again
                  </button>
                </div>
              )}
              {speaking && (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-surface-alt px-3 py-2">
                  <p className="text-xs text-muted">{note || 'Reading aloud with your device’s voice.'}</p>
                  <button type="button" onClick={stop} className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full bg-accent px-3 text-xs font-medium text-on-accent">
                    <Square size={14} aria-hidden /> Stop
                  </button>
                </div>
              )}
            </>
          ) : (
            <Segmented<SpeechSpeed> label="Playback speed" value={speed} onChange={changeSpeed} options={(['slow', 'normal'] as const).map((s) => ({ value: s, label: SPEECH_SPEED_LABEL[s] }))} />
          )}
          {error ? (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          ) : !recording && note ? (
            <p className="text-xs text-muted">{note}</p>
          ) : !recording && active === 'gu' ? (
            <p className="text-xs text-muted">{SPEECH_FALLBACK_NOTE.gu}</p>
          ) : null}
        </>
      )}
    </Card>
  )
}

/** Translations for the verse in the user's preferred order (never includes commentary). */
export function TranslationsSection({
  verse,
  order,
  gujarati,
  onRetryGujarati,
}: {
  verse: Verse
  order: TranslationLanguage[]
  gujarati: GujaratiState
  onRetryGujarati: () => void
}) {
  return (
    <section aria-labelledby="translations-heading" className="space-y-2">
      <h2 id="translations-heading" className="font-serif text-xl font-semibold">
        Translations
      </h2>
      {order.map((lang) => {
        if (lang === 'gu') return <GujaratiCard key="gu" state={gujarati} onRetry={onRetryGujarati} />
        const entry = primaryTranslation(verse, lang)
        return (
          <TranslationCard
            key={lang}
            label={lang === 'hi' ? 'Hindi' : 'English'}
            lang={lang}
            badge={entry?.range ? `Verses ${entry.range}` : undefined}
            text={entry?.text ?? (lang === 'hi' ? 'अनुवाद उपलब्ध नहीं है।' : 'Translation not available.')}
          />
        )
      })}
    </section>
  )
}

function ExpandableText({ text, lang, limit = 700 }: { text: string; lang: string; limit?: number }) {
  const [open, setOpen] = useState(false)
  const long = text.length > limit
  const shown = open || !long ? text : `${text.slice(0, limit).trimEnd()}…`
  return (
    <div>
      <p className={cx('translation-text text-muted', LANG_CLASS[lang])} lang={lang}>
        {shown}
      </p>
      {long && (
        <button type="button" onClick={() => setOpen((o) => !o)} className="mt-1 min-h-11 text-xs font-medium text-accent">
          {open ? 'Show less' : 'Read more'}
        </button>
      )}
    </div>
  )
}

export function entryLabel(entry: ContentEntry): string {
  const lang = LANG_NATIVE_LABEL[entry.lang]
  if (entry.isRenderingOfCommentary) return `${lang} rendering of the commentary`
  return `${lang} commentary`
}

export function CommentarySection({ verse, defaultAuthor, bare }: { verse: Verse; defaultAuthor: AuthorKey; bare?: boolean }) {
  const groups = getCommentaryGroups(verse)
  const [openKeys, setOpenKeys] = useState<Set<AuthorKey>>(() => {
    const preferred = groups.find((g) => g.authorKey === defaultAuthor) ?? groups[0]
    return new Set(preferred ? [preferred.authorKey] : [])
  })

  if (groups.length === 0) {
    return (
      <section aria-labelledby={bare ? undefined : 'commentary-heading'}>
        {!bare && (
          <h2 id="commentary-heading" className="mb-2 font-serif text-xl font-semibold">
            Commentary
          </h2>
        )}
        <Card className="text-sm text-muted">No commentary is available for this verse.</Card>
      </section>
    )
  }

  const toggle = (key: AuthorKey) =>
    setOpenKeys((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  if (bare) {
    // The screen already has a "Commentary" row, so the text follows it directly with no second heading.
    const entries = groups.flatMap((g) => g.entries)
    const languages = [...new Set(entries.map((e) => e.lang))]
    return (
      <section className="space-y-3 rounded-[18px] border border-line bg-surface px-4 py-4">
        {languages.length === 1 && languages[0] !== 'en' && <p className="text-xs text-muted">Available in {LANG_LABEL[languages[0]]} only</p>}
        {entries.map((entry) => (
          <ExpandableText key={entry.id} text={entry.text} lang={entry.lang} />
        ))}
      </section>
    )
  }

  return (
    <section aria-labelledby={bare ? undefined : 'commentary-heading'} className="space-y-2">
      {!bare && (
        <div>
          <h2 id="commentary-heading" className="font-serif text-xl font-semibold">
            Commentary
          </h2>
          <p className="mt-1 flex items-start gap-1.5 text-xs text-muted">
            <Sparkles size={14} className="mt-0.5 shrink-0" aria-hidden />
            Explains the verse in more depth, separate from the translation above.
          </p>
        </div>
      )}
      <div className="space-y-2">
        {groups.map((group) => {
          const open = openKeys.has(group.authorKey)
          const panelId = `commentary-${group.authorKey}`
          return (
            <Card key={group.authorKey} className="p-0">
              <button
                type="button"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => toggle(group.authorKey)}
                className="flex min-h-14 w-full items-center justify-between gap-3 rounded-card px-4 py-2 text-left"
              >
                <span className="min-w-0">
                  <span className="block text-base font-semibold">{group.languages.map((l) => LANG_LABEL[l]).join(' · ')} commentary</span>
                  {group.languages.length === 1 && group.languages[0] !== 'en' && <span className="mt-1 block text-xs text-muted">Available in {LANG_LABEL[group.languages[0]]} only</span>}
                </span>
                <ChevronDown size={20} strokeWidth={1.75} className={cx('shrink-0 text-muted transition-transform', open && 'rotate-180')} aria-hidden />
              </button>
              {open && (
                <div id={panelId} className="space-y-4 border-t border-line px-4 py-4">
                  {group.entries.map((entry) => (
                    <div key={entry.id}>
                      <p className="mb-1 text-[11px] font-medium uppercase tracking-wider text-muted">{entryLabel(entry)}</p>
                      <ExpandableText text={entry.text} lang={entry.lang} />
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )
        })}
      </div>
    </section>
  )
}
