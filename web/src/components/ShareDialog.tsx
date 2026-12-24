import { useEffect, useMemo, useState } from 'react'
import { Copy, Download, Share2 } from 'lucide-react'
import type { TranslationLanguage, VerseRef } from '@shared/types.ts'
import { CARD_TEMPLATES, CARD_TEMPLATE_IDS, buildShareText, composeCardContent, shareFileName } from '@shared/share.ts'
import type { CardFormat, CardTemplateId } from '@shared/share.ts'
import { useGujarati, useVerse } from '../hooks/useContent.ts'
import { useSettings } from '../hooks/useStore.ts'
import { renderShareBlob } from '../lib/shareImage.ts'
import { Button, ErrorState, Modal, Segmented, Skeleton } from '../components/ui.tsx'

const FORMATS: Array<{ value: CardFormat; label: string }> = [
  { value: 'portrait', label: 'Portrait 1080×1920' },
  { value: 'square', label: 'Square 1080×1080' },
]
const LANGS: Array<{ value: TranslationLanguage; label: string }> = [
  { value: 'hi', label: 'Hindi' },
  { value: 'gu', label: 'Gujarati' },
  { value: 'en', label: 'English' },
]

export default function ShareDialog({ verseRef, onClose }: { verseRef: VerseRef; onClose: () => void }) {
  const { settings } = useSettings()
  const { verse, loading, error, retry } = useVerse(verseRef.chapter, verseRef.verse)
  const [template, setTemplate] = useState<CardTemplateId>('saffron')
  const [format, setFormat] = useState<CardFormat>('portrait')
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
      setStatus('Image downloaded.')
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Download failed.')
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
      if ((e as DOMException)?.name !== 'AbortError') setStatus('Sharing failed. You can download the image instead.')
    }
  }

  const shareText = async () => {
    try {
      if (canShareText) await navigator.share({ text })
      else {
        await navigator.clipboard.writeText(text)
        setStatus('Verse text copied to the clipboard.')
      }
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return
      try {
        await navigator.clipboard.writeText(text)
        setStatus('Verse text copied to the clipboard.')
      } catch {
        setStatus('Could not share or copy the text.')
      }
    }
  }

  return (
    <Modal open onClose={onClose} title={`Share verse ${verseRef.chapter}.${verseRef.verse}`} wide>
      {loading && !verse ? (
        <Skeleton className="h-64 w-full" />
      ) : error || !verse || !content ? (
        <ErrorState message={error ?? 'Could not load this verse.'} onRetry={retry} />
      ) : (
        <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,16rem)]">
          <div className="flex min-h-72 items-center justify-center rounded-2xl bg-surface-alt p-3">
            {renderError ? (
              <p className="text-sm text-danger">{renderError}</p>
            ) : previewUrl && !waitingForGujarati ? (
              <img src={previewUrl} alt={`Preview of the ${format} share card for verse ${verseRef.chapter}.${verseRef.verse}`} className="max-h-[60vh] w-auto max-w-full rounded-xl shadow" />
            ) : (
              <Skeleton className="h-64 w-40" />
            )}
          </div>
          <div className="space-y-4">
            <div>
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-muted">Template</p>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Template">
                {CARD_TEMPLATE_IDS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={template === id}
                    onClick={() => setTemplate(id)}
                    className={`min-h-9 rounded-full border px-3 text-sm font-semibold ${template === id ? 'border-accent bg-accent text-on-accent' : 'border-line bg-surface'}`}
                  >
                    <span className="mr-1.5 inline-block h-3 w-3 rounded-full border border-line align-middle" style={{ background: CARD_TEMPLATES[id].background }} aria-hidden />
                    {CARD_TEMPLATES[id].label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-muted">Format</p>
              <Segmented label="Format" value={format} onChange={setFormat} options={FORMATS} />
            </div>
            <div>
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-muted">Translation</p>
              <Segmented label="Translation language" value={language} onChange={setLanguage} options={LANGS} />
              {language === 'gu' && gu.state.status === 'error' && (
                <p className="mt-2 text-xs text-danger">
                  {gu.state.message}{' '}
                  <button type="button" className="font-semibold underline" onClick={gu.retry}>
                    Retry
                  </button>
                </p>
              )}
              {language === 'gu' && <p className="mt-1 text-xs text-muted">Gujarati is machine-translated and labelled as such on the card.</p>}
            </div>
            <div className="flex flex-col gap-2">
              <Button icon={Share2} onClick={() => void shareImage()} disabled={!previewUrl || waitingForGujarati}>
                {canShareFiles ? 'Share image' : 'Save image'}
              </Button>
              <Button variant="secondary" icon={Download} onClick={() => void download()} disabled={!previewUrl || waitingForGujarati}>
                Download PNG
              </Button>
              <Button variant="secondary" icon={canShareText ? Share2 : Copy} onClick={() => void shareText()}>
                {canShareText ? 'Share as text' : 'Copy as text'}
              </Button>
            </div>
            {status && (
              <p role="status" className="text-sm text-muted">
                {status}
              </p>
            )}
          </div>
        </div>
      )}
    </Modal>
  )
}
