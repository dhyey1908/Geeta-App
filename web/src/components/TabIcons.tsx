import type { ReactNode } from 'react'

export const TABS = [
  { to: '/', label: 'Home', end: true },
  { to: '/read', label: 'Chapters', end: false },
  { to: '/explore', label: 'Explore', end: false },
  { to: '/saved', label: 'Saved', end: false },
] as const

const PATHS: Record<(typeof TABS)[number]['label'], ReactNode> = {
  Home: <path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" />,
  Chapters: <path d="M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1zM12 6v14" />,
  Explore: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M15 9l-2 4-4 2 2-4z" />
    </>
  ),
  Saved: <path d="M6 4h12v17l-6-4-6 4z" />,
}

/** The four tab icons from the design: 20 px, 2 px line, round joins. */
export function TabIcon({ name }: { name: (typeof TABS)[number]['label'] }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
      {PATHS[name]}
    </svg>
  )
}
