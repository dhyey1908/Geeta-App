import { useEffect, useMemo, useState } from 'react'
import { Copy, Share2 } from 'lucide-react'
import type { TranslationLanguage, VerseRef } from '@shared/types.ts'
import { CARD_TEMPLATES, CARD_TEMPLATE_IDS, buildShareText, composeCardContent, shareFileName } from '@shared/share.ts'
import type { CardFormat, CardTemplateId } from '@shared/share.ts'
import { useGujarati, useVerse } from '../hooks/useContent.ts'
import { useSettings } from '../hooks/useStore.ts'
import { renderShareBlob } from '../lib/shareImage.ts'
import { BTN_OUTLINE, BTN_PRIMARY, ErrorState, Modal, Segmented, Skeleton, cx } from '../components/ui.tsx'

const FORMATS: Array<{ value: CardFormat; label: string }> = [
  { value: 'square', label: 'Post' },
  { value: 'portrait', label: 'Story' },
]
const LANGS: Array<{ value: TranslationLanguage; label: string }> = [
  { value: 'hi', label: 'हिन्दी' },
  { value: 'gu', label: 'ગુજરાતી' },
  { value: 'en', label: 'English' },
]

export default function ShareDialog({ verseRef, onClose }: { verseRef: VerseRef; onClose: () => void }) {
  const { settings } = useSettings()
  const { verse, loading, error, retry } = useVerse(verseRef.chapter, verseRef.verse)
  const [template, setTemplate] = useState<CardTemplateId>('teal')
  const [format, setFormat] = useState<CardFormat>('square')
  const [language, setLanguage] = useState<TranslationLanguage>(settings.preferredLanguage)
  const gu = useGujarati(verse, language === 'gu')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [renderError, setRenderError] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)

  const guText = gu.state.status === 'ready' ? gu.state.text : null
  const content = useMemo(() => (verse ? composeCardContent(verse, language, guText) : null), [verse, language, guText])
  const waitingForGujarati = language === 'gu' && gu.state.status === 'loading'

  // Re-render the preview whenever an input changes.
  useEffect(() => {
    if (!content || waitingForGujarati) return
    let cancelled = false
    let url: string | null = null
    setRenderError(null)
    renderShareBlob(content, template, format)
      .then((blob) => {
        if (cancelled) return
        url = URL.createObjectURL(blob)
        setPreviewUrl(url)
      })
      .catch((e) => !cancelled && setRenderError(e instanceof Error ? e.message : 'Could not render the preview.'))
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [content, template, format, waitingForGujarati])

  const text = content ? buildShareText(content) : ''
  const canShareFiles = typeof navigator !== 'undefined' && typeof navigator.canShare === 'function'
  const canShareText = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  const getBlob = () => (content ? renderShareBlob(content, template, format) : Promise.reject(new Error('Nothing to share yet.')))

  const download = async () => {
    try {
      const blob = await getBlob()
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = shareFileName(verseRef, format)
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 2000)
      setStatus('Image saved.')
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Saving failed.')
    }
  }

  const shareImage = async () => {
    try {
      const blob = await getBlob()
      const file = new File([blob], shareFileName(verseRef, format), { type: 'image/png' })
      if (canShareFiles && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: content?.reference, text: content?.reference })
        setStatus(null)
      } else {
        await download()
      }
    } catch (e) {
      if ((e as DOMException)?.name !== 'AbortError') setStatus('Sharing failed. You can save the image instead.')
    }
  }

  const shareText = async () => {
    try {
      if (canShareText) await navigator.share({ text })
      else {
        await navigator.clipboard.writeText(text)
        setStatus('Verse text copied.')
      }
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return
      try {
        await navigator.clipboard.writeText(text)
        setStatus('Verse text copied.')
      } catch {
        setStatus('Could not share or copy the text.')
      }
    }
  }

  const portrait = format === 'portrait'
  return (
    <Modal open onClose={onClose} title={`Share verse ${verseRef.chapter}.${verseRef.verse}`}>
      {loading && !verse ? (
        <Skeleton className="h-64 w-full" />
      ) : error || !verse || !content ? (
        <ErrorState message={error ?? 'Could not load this verse.'} onRetry={retry} />
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex justify-center">
            {renderError ? (
              <p role="alert" className="text-sm text-danger">
                {renderError}
              </p>
            ) : previewUrl && !waitingForGujarati ? (
              <img
                src={previewUrl}
                alt={`Preview of the ${portrait ? 'story' : 'post'} card for verse ${verseRef.chapter}.${verseRef.verse}`}
                className={cx('rounded-[18px] object-contain shadow', portrait ? 'h-[312px] w-auto' : 'h-auto w-[250px]')}
              />
            ) : (
              <Skeleton className={cx('!rounded-[18px]', portrait ? 'h-[312px] w-[176px]' : 'h-[250px] w-[250px]')} />
            )}
          </div>

          <div role="radiogroup" aria-label="Card colour" className="flex justify-center gap-3.5">
            {CARD_TEMPLATE_IDS.map((id) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={template === id}
                aria-label={CARD_TEMPLATES[id].label}
                onClick={() => setTemplate(id)}
                className={cx('h-12 w-12 rounded-full border-[3px]', template === id ? 'border-progress' : 'border-white shadow-[0_0_0_1px_var(--c-outline)]')}
                style={{ background: CARD_TEMPLATES[id].background }}
              />
            ))}
          </div>

          <Segmented label="Format" value={format} onChange={setFormat} options={FORMATS} />
          <Segmented label="Meaning on the card" value={language} onChange={setLanguage} options={LANGS} />
          {language === 'gu' && gu.state.status === 'error' && (
            <p className="text-xs text-danger">
              {gu.state.message}{' '}
              <button type="button" className="font-semibold underline" onClick={gu.retry}>
                Retry
              </button>
            </p>
          )}
          {language === 'gu' && <p className="text-xs text-muted">Gujarati is machine translated and says so on the card.</p>}

          <div className="flex gap-2.5">
            <button type="button" onClick={() => void shareImage()} disabled={!previewUrl || waitingForGujarati} className={`${BTN_PRIMARY} flex-[3]`}>
              <Share2 size={18} aria-hidden /> Share
            </button>
            <button type="button" onClick={() => void download()} disabled={!previewUrl || waitingForGujarati} className={`${BTN_OUTLINE} flex-[2] whitespace-nowrap px-3`}>
              Save image
            </button>
          </div>
          <button type="button" onClick={() => void shareText()} className="flex min-h-11 items-center justify-center gap-2 text-sm font-semibold text-accent">
            {canShareText ? <Share2 size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
            {canShareText ? 'Share as text' : 'Copy as text'}
          </button>
          {status && (
            <p role="status" className="text-center text-sm text-muted">
              {status}
            </p>
          )}
        </div>
      )}
    </Modal>
  )
}
