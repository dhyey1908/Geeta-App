import type { Verse } from '@shared/types.ts'
import { primaryTranslation } from '@shared/verseContent.ts'
import { useGujarati } from './useContent.ts'
import { useSettings } from './useStore.ts'

/** The verse's meaning in the reader's preferred language (Gujarati is translated on the device). */
export function useMeaning(verse: Verse | null): { text: string; lang: 'hi' | 'gu' | 'en'; machine: boolean } {
  const { settings } = useSettings()
  const wantsGujarati = settings.preferredLanguage === 'gu'
  const { state: gu } = useGujarati(verse, wantsGujarati)
  if (!verse) return { text: '', lang: 'hi', machine: false }
  if (wantsGujarati && gu.status === 'ready') return { text: gu.text, lang: 'gu', machine: true }
  const lang = settings.preferredLanguage === 'en' ? 'en' : 'hi'
  const own = primaryTranslation(verse, lang)
  if (own) return { text: own.text, lang, machine: false }
  // No English exists for a few verses; the Hindi is shown rather than an empty meaning.
  const hindi = lang === 'en' ? primaryTranslation(verse, 'hi') : null
  return hindi ? { text: hindi.text, lang: 'hi', machine: false } : { text: '', lang, machine: false }
}
