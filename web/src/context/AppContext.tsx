import { createContext, lazy, Suspense, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import type { VerseRef } from '@shared/types.ts'
import { FONT_SCALE } from '@shared/settings.ts'
import { THEMES, resolveThemeName } from '@shared/theme.ts'
import { localDateKey } from '@shared/daily.ts'
import { shouldFireWebReminder } from '@shared/reminders.ts'
import { STORAGE_KEYS } from '@shared/constants.ts'
import { initServices, kv, loadDailyShloka } from '../services/index.ts'
import { useSettings } from '../hooks/useStore.ts'
import { showDailyReminder } from '../lib/notifications.ts'

const ShareDialog = lazy(() => import('../components/ShareDialog.tsx'))

interface AppContextValue {
  openShare: (ref: VerseRef) => void
}

const AppContext = createContext<AppContextValue | null>(null)

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>')
  return ctx
}

function useSystemScheme(): 'light' | 'dark' {
  const query = '(prefers-color-scheme: dark)'
  const [dark, setDark] = useState(() => window.matchMedia?.(query).matches ?? false)
  useEffect(() => {
    const mq = window.matchMedia?.(query)
    if (!mq) return
    const onChange = () => setDark(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return dark ? 'dark' : 'light'
}

/** Applies theme + font scale to the document and runs the (page-open) daily reminder. */
function useDocumentSettings() {
  const { settings } = useSettings()
  const system = useSystemScheme()
  const navigate = useNavigate()

  useEffect(() => {
    const name = resolveThemeName(settings.theme, system)
    const root = document.documentElement
    root.setAttribute('data-theme', name)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEMES[name].colors.bg)
  }, [settings.theme, system])

  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--sk-scale', String(FONT_SCALE[settings.sanskritFontSize]))
    root.style.setProperty('--tr-scale', String(FONT_SCALE[settings.translationFontSize]))
  }, [settings.sanskritFontSize, settings.translationFontSize])

  const { enabled, hour, minute } = settings.notifications
  useEffect(() => {
    if (!enabled || typeof Notification === 'undefined' || Notification.permission !== 'granted') return
    let stopped = false
    const check = async () => {
      const today = localDateKey()
      const last = await kv.getItem(STORAGE_KEYS.webReminderLastFired)
      if (stopped || !shouldFireWebReminder(new Date(), hour, minute, last, today)) return
      const daily = await loadDailyShloka(kv, today)
      const url = `/verse/${daily.chapter}/${daily.verse}`
      const shown = await showDailyReminder(url, () => navigate(url))
      if (shown) await kv.setItem(STORAGE_KEYS.webReminderLastFired, today)
    }
    void check()
    const id = window.setInterval(() => void check(), 30_000)
    return () => {
      stopped = true
      window.clearInterval(id)
    }
  }, [enabled, hour, minute, navigate])
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [sharing, setSharing] = useState<VerseRef | null>(null)

  useEffect(() => {
    let cancelled = false
    initServices()
      .catch((err) => console.error('[init] failed', err))
      .finally(() => !cancelled && setReady(true))
    return () => {
      cancelled = true
    }
  }, [])

  const value = useMemo<AppContextValue>(() => ({ openShare: setSharing }), [])

  if (!ready) {
    // Theme is already applied by the inline script in index.html, so this never flashes.
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg text-accent font-serif text-4xl" role="status" aria-label="Loading">
        ॐ
      </div>
    )
  }

  return (
    <AppContext.Provider value={value}>
      <DocumentSettings />
      {children}
      {sharing && (
        <Suspense fallback={null}>
          <ShareDialog verseRef={sharing} onClose={() => setSharing(null)} />
        </Suspense>
      )}
    </AppContext.Provider>
  )
}

function DocumentSettings() {
  useDocumentSettings()
  return null
}
