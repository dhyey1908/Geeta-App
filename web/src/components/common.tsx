import { useMemo } from 'react'
import { Bookmark, Share2 } from 'lucide-react'
import { splitByMatches } from '@shared/text.ts'
import { useBookmarks } from '../hooks/useStore.ts'
import { useApp } from '../context/AppContext.tsx'
import { IconButton } from './ui.tsx'

export function HighlightText({ text, tokens, className }: { text: string; tokens: readonly string[]; className?: string }) {
  const parts = useMemo(() => splitByMatches(text, tokens), [text, tokens])
  return (
    <span className={className}>
      {parts.map((p, i) => (p.match ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>))}
    </span>
  )
}

export function BookmarkButton({ chapter, verse, slok }: { chapter: number; verse: number; slok?: string }) {
  const { isBookmarked, toggle } = useBookmarks()
  const active = isBookmarked(chapter, verse)
  return (
    <IconButton
      icon={Bookmark}
      active={active}
      label={active ? `Remove bookmark ${chapter}.${verse}` : `Bookmark ${chapter}.${verse}`}
      onClick={() => toggle({ chapter, verse, slok })}
    />
  )
}

export function ShareButton({ chapter, verse }: { chapter: number; verse: number }) {
  const { openShare } = useApp()
  return <IconButton icon={Share2} label={`Share verse ${chapter}.${verse}`} onClick={() => openShare({ chapter, verse })} />
}

export function formatDate(timestamp: number): string {
  if (!timestamp) return ''
  const d = new Date(timestamp)
  const now = new Date()
  if (d.toDateString() === now.toDateString()) return 'Today'
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return d.toLocaleDateString(undefined, d.getFullYear() === now.getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
