import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import type { TranslationLanguage } from '@shared/types.ts'
import { APP_NAME } from '@shared/constants.ts'
import { useProgress, useSettings } from '../hooks/useStore.ts'
import { requestWebNotificationPermission, webNotificationSupport } from '../lib/notifications.ts'
import { BTN_PRIMARY, cx } from '../components/ui.tsx'

export const WELCOME_DONE_KEY = 'gs_welcome_done'

export function welcomeDone(): boolean {
  try {
    return localStorage.getItem(WELCOME_DONE_KEY) === '1'
  } catch {
    return true
  }
}

function markWelcomeDone() {
  try {
    localStorage.setItem(WELCOME_DONE_KEY, '1')
  } catch {
    /* private mode: the screen simply shows again next time */
  }
}

/** Sends brand-new readers to the welcome screen once; anyone with reading history is left alone. */
export function FirstLaunchGate({ children }: { children: React.ReactNode }) {
  const { state } = useProgress()
  const started = state.last != null || Object.keys(state.completed).length > 0
  if (!welcomeDone() && !started) return <Navigate to="/welcome" replace />
  return <>{children}</>
}

const LANGS: Array<{ id: TranslationLanguage; label: string }> = [
  { id: 'hi', label: 'हिन्दी' },
  { id: 'gu', label: 'ગુજરાતી' },
  { id: 'en', label: 'English' },
]
const TIMES = [
  { hour: 7, label: '7:00 am' },
  { hour: 13, label: '1:00 pm' },
  { hour: 21, label: '9:00 pm' },
]

export default function WelcomePage() {
  const { settings, update } = useSettings()
  const navigate = useNavigate()
  const [lang, setLang] = useState<TranslationLanguage>(settings.preferredLanguage)
  const [hour, setHour] = useState(7)
  const [note, setNote] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const start = async () => {
    setBusy(true)
    setNote(null)
    update({ preferredLanguage: lang })
    let enabled = false
    const support = webNotificationSupport()
    if (support === 'granted') enabled = true
    else if (support === 'default') enabled = (await requestWebNotificationPermission()) === 'granted'
    update({ preferredLanguage: lang, notifications: { enabled, hour, minute: 0 } })
    markWelcomeDone()
    if (!enabled) {
      // Tell the reader why there will be no reminder, then continue.
      setNote(support === 'unsupported' ? 'Phone notifications are not available here. You can turn them on later in Settings.' : 'Notifications were not allowed. You can turn them on later in Settings.')
      setBusy(false)
      window.setTimeout(() => navigate('/', { replace: true }), 1800)
      return
    }
    navigate('/', { replace: true })
  }

  const skip = () => {
    update({ preferredLanguage: lang, notifications: { ...settings.notifications, enabled: false } })
    markWelcomeDone()
    navigate('/', { replace: true })
  }

  return (
    <div className="-mx-4 -mt-4 -mb-6 flex min-h-[100dvh] flex-col bg-bg text-fg">
      <header className="flex flex-col items-center gap-1.5 rounded-b-[32px] bg-hero-deep px-6 pb-3.5 pt-3 text-on-hero">
        <img src="/logo-full.png" alt={`${APP_NAME} logo: Krishna as charioteer above an open book`} className="h-40 w-40 rounded-[36px] object-cover" />
        <h1 className="text-[27px] leading-[1.25]" lang="hi">गीता सारथी</h1>
        <p className="text-base text-gold-text">One shloka every day</p>
      </header>

      <main className="flex flex-1 flex-col gap-3 px-5 pb-3 pt-3.5">
        <section className="flex flex-col gap-2.5" aria-labelledby="lang-h">
          <h2 id="lang-h" className="text-[17px] font-semibold">Read the meaning in</h2>
          {LANGS.map((l) => {
            const on = lang === l.id
            return (
              <button
                key={l.id}
                type="button"
                aria-pressed={on}
                onClick={() => setLang(l.id)}
                className={cx('flex h-11 items-center justify-between rounded-2xl border-2 px-[18px] text-lg font-semibold', on ? 'border-accent bg-accent-soft' : 'border-line bg-surface')}
              >
                {l.label}
                <span className={cx('box-border h-5 w-5 rounded-full', on ? 'border-[6px] border-accent' : 'border-2 border-outline')} aria-hidden />
              </button>
            )
          })}
        </section>

        <section className="flex flex-col gap-2.5" aria-labelledby="time-h">
          <h2 id="time-h" className="text-[17px] font-semibold">Remind me daily at</h2>
          <div className="grid grid-cols-3 gap-2">
            {TIMES.map((t) => {
              const on = hour === t.hour
              return (
                <button
                  key={t.hour}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setHour(t.hour)}
                  className={cx('h-11 rounded-[14px] border text-[15px] font-semibold', on ? 'border-accent bg-accent text-on-accent' : 'border-line bg-surface text-fg')}
                >
                  {t.label}
                </button>
              )
            })}
          </div>
        </section>

        <p className="text-[13px] leading-snug text-muted">You will get a daily phone notification with the shloka. The first time, the app saves the text of all 700 verses on your phone (about 16 MB) so reading and search work offline.</p>

        <div className="flex-1" />
        {note && (
          <p role="status" className="rounded-2xl bg-accent-soft px-4 py-3 text-sm text-fg">
            {note}
          </p>
        )}
        <button type="button" onClick={() => void start()} disabled={busy} className={cx(BTN_PRIMARY, 'h-12 shrink-0 text-lg')}>
          Start reading
        </button>
        <button type="button" onClick={skip} disabled={busy} className="flex h-11 shrink-0 items-center justify-center text-[15px] font-semibold text-muted">
          Skip the reminder
        </button>
      </main>
    </div>
  )
}
