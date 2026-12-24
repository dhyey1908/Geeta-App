import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Bell, BellOff, ChevronDown, ChevronRight } from 'lucide-react'
import type { AppSettings, FontSize, ThemePreference, TranslationLanguage } from '@shared/types.ts'
import { FONT_SIZES, FONT_SIZE_LABEL, THEME_LABEL, THEME_PREFERENCES } from '@shared/settings.ts'
import { formatReminderTime, parseTimeInput, toTimeInputValue } from '@shared/reminders.ts'
import { audioStore } from '../lib/audioLibrary.ts'
import { overallProgress } from '@shared/progress.ts'
import { localDateKey } from '@shared/daily.ts'
import { loadDailyShloka, kv } from '../services/index.ts'
import { useDownloads, useProgress, useSettings } from '../hooks/useStore.ts'
import { requestWebNotificationPermission, showDailyReminder, webNotificationSupport } from '../lib/notifications.ts'
import type { WebNotificationSupport } from '../lib/notifications.ts'
import { formatBytes } from '../components/common.tsx'
import { BackHeader, Button, ConfirmDialog, Segmented, Toggle } from '../components/ui.tsx'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h2 className="px-1 text-[13px] font-semibold uppercase tracking-[0.04em] text-muted">{title}</h2>
      <div className="flex flex-col gap-2 rounded-[18px] border border-line bg-surface px-3.5 py-2.5">{children}</div>
    </section>
  )
}

const FONT_OPTIONS = FONT_SIZES.map((v) => ({ value: v, label: FONT_SIZE_LABEL[v] }))
const LANG_OPTIONS: Array<{ value: TranslationLanguage; label: string }> = [
  { value: 'hi', label: 'हिन्दी' },
  { value: 'gu', label: 'ગુજરાતી' },
  { value: 'en', label: 'English' },
]
const LANG_NAME: Record<TranslationLanguage, string> = { hi: 'Hindi', gu: 'Gujarati', en: 'English' }

/** A row that opens another screen or confirms a data change. */
const ROW = 'flex min-h-[52px] w-full items-center justify-between gap-2 rounded-[18px] border border-line bg-surface px-3.5 text-left text-base font-semibold'

export default function SettingsPage() {
  const { settings, update, reset } = useSettings()
  const progress = useProgress()
  const { state: dl } = useDownloads()
  const [confirm, setConfirm] = useState<null | 'settings' | 'progress'>(null)
  const [permission, setPermission] = useState<WebNotificationSupport>(webNotificationSupport())
  const [notice, setNotice] = useState<string | null>(null)
  const [audioBytes, setAudioBytes] = useState(0)
  const overall = overallProgress(progress.state)

  useEffect(() => {
    let live = true
    void audioStore.usage().then((u) => live && setAudioBytes(u.bytes))
    return () => {
      live = false
    }
  }, [])

  const setVisible = (lang: TranslationLanguage, value: boolean) =>
    update({ visibleTranslations: { ...settings.visibleTranslations, [lang]: value } as AppSettings['visibleTranslations'] })

  const setNotifications = (patch: Partial<AppSettings['notifications']>) => update({ notifications: { ...settings.notifications, ...patch } })

  const toggleReminders = async (on: boolean) => {
    setNotice(null)
    if (!on) return setNotifications({ enabled: false })
    let status = webNotificationSupport()
    if (status === 'unsupported') {
      setPermission(status)
      return setNotice('Phone notifications are not available here. You can still read the daily shloka on the Home screen.')
    }
    if (status === 'default') status = await requestWebNotificationPermission()
    setPermission(status)
    if (status === 'granted') setNotifications({ enabled: true })
    else if (status !== 'denied') setNotice('Notifications were not allowed. Turn them on in your phone’s notification settings for this app, then try again.')
  }

  const sendTest = async () => {
    const daily = await loadDailyShloka(kv, localDateKey())
    const ok = await showDailyReminder(`/verse/${daily.chapter}/${daily.verse}`, () => {
      window.location.assign(`/verse/${daily.chapter}/${daily.verse}`)
    })
    setNotice(ok ? 'Test notification sent.' : 'Could not show a notification.')
  }

  // One "Text size" control moves both sizes together; the two can still be set apart below.
  const sizeIndex = FONT_SIZES.indexOf(settings.sanskritFontSize)
  const step = (d: number) => {
    const size = FONT_SIZES[Math.max(0, Math.min(FONT_SIZES.length - 1, sizeIndex + d))]
    update({ sanskritFontSize: size, translationFontSize: size })
  }
  const stepBtn = 'h-11 w-11 rounded-xl border border-line bg-surface text-fg disabled:opacity-40'

  return (
    <div className="flex flex-col gap-3">
      <BackHeader to="/" title="Settings" />

      <Section title="Reading">
        <p className="text-base font-semibold">Theme</p>
        <Segmented<ThemePreference> label="Theme" value={settings.theme} onChange={(theme) => update({ theme })} options={THEME_PREFERENCES.map((v) => ({ value: v, label: THEME_LABEL[v] }))} />
        <div className="flex items-center justify-between">
          <span className="text-base font-semibold">Text size</span>
          <span className="flex items-center gap-2.5">
            <button type="button" aria-label="Smaller text" disabled={sizeIndex <= 0} onClick={() => step(-1)} className={`${stepBtn} text-[15px]`}>
              A−
            </button>
            <span className="w-14 text-center font-bold" aria-live="polite">
              {FONT_SIZE_LABEL[settings.sanskritFontSize]}
            </span>
            <button type="button" aria-label="Larger text" disabled={sizeIndex >= FONT_SIZES.length - 1} onClick={() => step(1)} className={`${stepBtn} text-xl`}>
              A+
            </button>
          </span>
        </div>
        <p className="text-base font-semibold">Meaning language</p>
        <Segmented<TranslationLanguage> label="Meaning language" value={settings.preferredLanguage} onChange={(preferredLanguage) => update({ preferredLanguage })} options={LANG_OPTIONS} />
        <Toggle checked={settings.showTransliteration} onChange={(showTransliteration) => update({ showTransliteration })} label="Show transliteration" />

        <details className="group border-t border-line pt-1">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-semibold text-accent [&::-webkit-details-marker]:hidden">
            More reading options
            <ChevronDown size={18} className="transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="flex flex-col gap-2 pb-2">
            <p className="text-sm font-semibold">Shloka size</p>
            <Segmented<FontSize> label="Shloka size" value={settings.sanskritFontSize} onChange={(sanskritFontSize) => update({ sanskritFontSize })} options={FONT_OPTIONS} />
            <p className="text-sm font-semibold">Meaning size</p>
            <Segmented<FontSize> label="Meaning size" value={settings.translationFontSize} onChange={(translationFontSize) => update({ translationFontSize })} options={FONT_OPTIONS} />
            <p className="text-sm font-semibold">Languages shown on each verse</p>
            {LANG_OPTIONS.map(({ value }) => (
              <Toggle
                key={value}
                checked={settings.visibleTranslations[value]}
                onChange={(v) => setVisible(value, v)}
                label={LANG_NAME[value]}
                description={value === 'gu' ? 'Machine translated from Hindi' : undefined}
                disabled={settings.visibleTranslations[value] && Object.values(settings.visibleTranslations).filter(Boolean).length === 1}
              />
            ))}
            <p className="text-xs text-muted">At least one language stays visible.</p>
          </div>
        </details>
      </Section>

      <Section title="Daily reminder">
        <Toggle
          checked={settings.notifications.enabled && permission === 'granted'}
          onChange={(v) => void toggleReminders(v)}
          label="Remind me to read"
          description={`At ${formatReminderTime(settings.notifications.hour, settings.notifications.minute)}`}
        />
        <div className="flex items-center justify-between gap-2 text-[15px] text-muted">
          <label htmlFor="reminder-time">Time</label>
          <input
            id="reminder-time"
            type="time"
            value={toTimeInputValue(settings.notifications.hour, settings.notifications.minute)}
            onChange={(e) => {
              const t = parseTimeInput(e.target.value)
              if (t) setNotifications(t)
            }}
            className="h-11 rounded-xl border border-line bg-surface px-4 text-base font-bold tabular-nums text-fg"
          />
        </div>
        {permission === 'granted' && (
          <Button variant="secondary" icon={Bell} onClick={() => void sendTest()} className="self-start">
            Send a test
          </Button>
        )}
        <p className="flex items-start gap-2 text-xs text-muted">
          {permission === 'unsupported' ? <BellOff size={14} className="mt-0.5 shrink-0" aria-hidden /> : <Bell size={14} className="mt-0.5 shrink-0" aria-hidden />}
          <span>
            {permission === 'unsupported'
              ? 'Notifications do not work on this device’s browser.'
              : permission === 'denied'
                ? 'Notifications are blocked. Turn them on in your phone’s notification settings for this app.'
                : 'On the web, the reminder only appears while Gita Saarthi is open. The phone app sends reminders at the chosen time even when it is closed.'}
          </span>
        </p>
        {notice && (
          <p role="status" className="rounded-xl bg-surface-alt p-3 text-sm">
            {notice}
          </p>
        )}
      </Section>

      <section className="flex flex-col gap-1.5">
        <h2 className="px-1 text-[13px] font-semibold uppercase tracking-[0.04em] text-muted">Offline</h2>
        <Link to="/offline" className={ROW}>
          Downloads
          <span className="flex items-center gap-2 text-sm font-medium text-muted">
            {formatBytes(dl.usage.bytes + audioBytes)}
            <ChevronRight size={18} aria-hidden />
          </span>
        </Link>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-[13px] font-semibold uppercase tracking-[0.04em] text-muted">Data</h2>
        <button type="button" disabled={overall.read === 0 && !progress.state.last} onClick={() => setConfirm('progress')} className={`${ROW} text-danger disabled:opacity-50`}>
          <span>
            Reset reading progress
            <span className="block text-xs font-normal text-muted">
              {overall.read} of {overall.total} verses marked as read
            </span>
          </span>
          <ChevronRight size={18} className="text-muted" aria-hidden />
        </button>
        <button type="button" onClick={() => setConfirm('settings')} className={`${ROW} text-danger`}>
          Reset settings
          <ChevronRight size={18} className="text-muted" aria-hidden />
        </button>
      </section>

      <ConfirmDialog
        open={confirm === 'progress'}
        title="Reset reading progress?"
        message="All verses will be marked unread and “Continue reading” will start over. Bookmarks and notes are not affected. This cannot be undone."
        confirmLabel="Reset progress"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          progress.reset()
          setConfirm(null)
        }}
      />
      <ConfirmDialog
        open={confirm === 'settings'}
        title="Reset settings?"
        message="Theme, text sizes, languages and the reminder return to their defaults. Your bookmarks, notes and progress are kept."
        confirmLabel="Reset settings"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          reset()
          setConfirm(null)
        }}
      />
    </div>
  )
}
