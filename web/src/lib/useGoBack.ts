import { useCallback } from 'react'
import type { MouseEvent } from 'react'
import { useNavigate } from 'react-router-dom'

/** True when the reader got here from another screen of the app (so "back" should return there). */
function hasAppHistory(): boolean {
  const idx = (window.history.state as { idx?: number } | null)?.idx
  return typeof idx === 'number' && idx > 0
}

/**
 * Back goes to the screen the reader came from (a topic, search, Home…). Only when the page was opened
 * directly, with nothing behind it, does it go to `fallback`.
 */
export function useGoBack(fallback: string) {
  const navigate = useNavigate()
  const goBack = useCallback(() => {
    if (hasAppHistory()) navigate(-1)
    else navigate(fallback, { replace: true })
  }, [navigate, fallback])
  /** For a link whose href is the fallback: a plain tap goes back instead. */
  const onLinkClick = useCallback(
    (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
      e.preventDefault()
      goBack()
    },
    [goBack],
  )
  return { goBack, onLinkClick }
}
