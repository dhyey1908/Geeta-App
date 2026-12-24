import { toAsciiDigits } from '@shared/text.ts'

/** "2.47", "2 47", "2:47" → a verse; a lone "2" → a chapter; anything else → null. */
export function parseGoTo(input: string): { chapter: number; verse: number | null } | null {
  const m = /^\s*(\d{1,2})(?:\s*[.:\-,\s]\s*(\d{1,3}))?\s*$/.exec(toAsciiDigits(input))
  if (!m) return null
  return { chapter: Number(m[1]), verse: m[2] ? Number(m[2]) : null }
}
