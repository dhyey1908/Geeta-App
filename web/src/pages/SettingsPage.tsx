import { useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Bell, BellOff, CloudDownload, ExternalLink } from 'lucide-react'
import type { AppSettings, FontSize, ThemePreference, TranslationLanguage } from '@shared/types.ts'
import { APP_NAME, APP_VERSION } from '@shared/constants.ts'
import { FONT_SIZES, FONT_SIZE_LABEL, THEME_LABEL, THEME_PREFERENCES } from '@shared/settings.ts'
import { formatReminderTime, parseTimeInput, toTimeInputValue } from '@shared/reminders.ts'
import { DATA_SOURCE, TRANSLATION_SERVICE, attributionLines } from '@shared/about.ts'
import { AUDIO_SOURCE } from '../lib/audioLibrary.ts'
import { overallProgress } from '@shared/progress.ts'
import { localDateKey } from '@shared/daily.ts'
import { loadDailyShloka, kv } from '../services/index.ts'
import { useProgress, useSettings } from '../hooks/useStore.ts'
import { requestWebNotificationPermission, showDailyReminder, webNotificationSupport } from '../lib/notifications.ts'
import type { WebNotificationSupport } from '../lib/notifications.ts'
import { Button, Card, ConfirmDialog, PageHeader, Segmented, Toggle } from '../components/ui.tsx'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1">
      <h2 className="px-1 font-sans text-xs font-medium uppercase tracking-wider text-muted">{title}</h2>
      <Card className="flex flex-col gap-4">{children}</Card>
    </section>
  )
}

const FONT_OPTIONS = FONT_SIZES.map((v) => ({ value: v, label: FONT_SIZE_LABEL[v] }))
const LANG_OPTIONS: Array<{ value: TranslationLanguage; label: string }> = [
  { value: 'hi', label: 'Hindi' },
  { value: 'gu', label: 'Gujarati' },
  { value: 'en', label: 'English' },
]

export default function SettingsPage() {
  const { settings, update, reset } = useSettings()
  const progress = useProgress()
  const [confirm, setConfirm] = useState<null | 'settings' | 'progress'>(null)
  const [permission, setPermission] = useState<WebNotificationSupport>(webNotificationSupport())
  const [notice, setNotice] = useState<string | null>(null)
  const overall = overallProgress(progress.state)

  const setVisible = (lang: TranslationLanguage, value: boolean) =>
    update({ visibleTranslations: { ...settings.visibleTranslations, [lang]: value } as AppSettings['visibleTranslations'] })

  const setNotifications = (patch: Partial<AppSettings['notifications']>) => update({ notifications: { ...settings.notifications, ...patch } })

  const toggleReminders = async (on: boolean) => {
    setNotice(null)
    if (!on) return setNotifications({ enabled: false })
    let status = webNotificationSupport()
    if (status === 'unsupported') {
      setPermission(status)
      return setNotice('This browser does not support notifications. You can still read the daily shloka on the Home page.')
    }
    if (status === 'default') status = await requestWebNotificationPermission()
    setPermission(status)
    if (status === 'granted') setNotifications({ enabled: true })
    else setNotice('Notifications are blocked. Allow them in your browser’s site settings, then try again.')
  }

  const sendTest = async () => {
    const daily = await loadDailyShloka(kv, localDateKey())
    const ok = await showDailyReminder(`/verse/${daily.chapter}/${daily.verse}`, () => {
      window.location.assign(`/verse/${daily.chapter}/${daily.verse}`)
    })
    setNotice(ok ? 'Test notification sent.' : 'Could not show a notification.')
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader tab title="Settings" subtitle="Changes apply immediately and are saved on this device." />

      <Section title="Appearance">
        <div>
          <p className="mb-1 font-sans text-base font-semibold">Theme</p>
          <Segmented<ThemePreference>
            label="Theme"
            value={settings.theme}
            onChange={(theme) => update({ theme })}
            options={THEME_PREFERENCES.map((v) => ({ value: v, label: THEME_LABEL[v] }))}
          />
        </div>
        <div>
          <p className="mb-1 font-sans text-base font-semibold">Sanskrit font size</p>
          <Segmented<FontSize> label="Sanskrit font size" value={settings.sanskritFontSize} onChange={(sanskritFontSize) => update({ sanskritFontSize })} options={FONT_OPTIONS} />
        </div>
        <div>
          <p className="mb-1 font-sans text-base font-semibold">Translation font size</p>
          <Segmented<FontSize> label="Translation font size" value={settings.translationFontSize} onChange={(translationFontSize) => update({ translationFontSize })} options={FONT_OPTIONS} />
        </div>
        <div className="flex flex-col gap-1 rounded-tile border border-line bg-surface-alt p-2 text-center">
          <span className="text-[11px] font-medium text-muted">Live preview</span>
          <p className="sanskrit" lang="sa">
            कर्मण्येवाधिकारस्ते मा फलेषु कदाचन ।
          </p>
          {settings.showTransliteration && <p className="text-xs italic text-muted">karmaṇyevādhikāraste mā phaleṣu kadācana</p>}
          <p className="translation-text lang-hi text-muted" lang="hi">तेरा कर्म करने में ही अधिकार है, फलों में कभी नहीं।</p>
        </div>
      </Section>

      <Section title="Reading">
        <div>
          <p className="mb-1 font-sans text-base font-semibold">Preferred translation language</p>
          <Segmented<TranslationLanguage> label="Preferred translation language" value={settings.preferredLanguage} onChange={(preferredLanguage) => update({ preferredLanguage })} options={LANG_OPTIONS} />
          <p className="mt-1 text-xs text-muted">Shown first on each verse, on the daily shloka and on share cards.</p>
        </div>
        <div className="flex flex-col">
          <Toggle checked={settings.showTransliteration} onChange={(showTransliteration) => update({ showTransliteration })} label="Show Roman transliteration" />
          {LANG_OPTIONS.map(({ value, label }) => (
            <Toggle
              key={value}
              checked={settings.visibleTranslations[value]}
              onChange={(v) => setVisible(value, v)}
              label={`Show ${label} translation`}
              description={value === 'gu' ? 'Machine translated from Hindi' : undefined}
              disabled={settings.visibleTranslations[value] && Object.values(settings.visibleTranslations).filter(Boolean).length === 1}
            />
          ))}
        </div>
        <p className="text-xs text-muted">At least one translation stays visible.</p>
      </Section>

      <Section title="Daily reminder">
        <Toggle
          checked={settings.notifications.enabled && permission === 'granted'}
          onChange={(v) => void toggleReminders(v)}
          label="Remind me to read today’s shloka"
          description={`Browser notification at ${formatReminderTime(settings.notifications.hour, settings.notifications.minute)}`}
        />
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="reminder-time" className="mb-1 block text-xs font-medium uppercase tracking-wider text-muted">
              Reminder time
            </label>
            <input
              id="reminder-time"
              type="time"
              value={toTimeInputValue(settings.notifications.hour, settings.notifications.minute)}
              onChange={(e) => {
                const t = parseTimeInput(e.target.value)
                if (t) setNotifications(t)
              }}
              className="min-h-10 rounded-tile border border-line bg-bg px-3 text-base tabular-nums"
            />
          </div>
          {permission === 'granted' && (
            <Button variant="secondary" icon={Bell} onClick={() => void sendTest()}>
              Send test
            </Button>
          )}
        </div>
        <p className="flex items-start gap-2 text-xs text-muted">
          {permission === 'unsupported' ? <BellOff size={14} className="mt-0.5 shrink-0" aria-hidden /> : <Bell size={14} className="mt-0.5 shrink-0" aria-hidden />}
          <span>
            {permission === 'unsupported'
              ? 'This browser does not support notifications.'
              : permission === 'denied'
                ? 'Notifications are blocked for this site in your browser settings.'
                : 'The web reminder only appears while Gita Saarthi is open in a browser tab. It is not a background push notification; install the mobile app for scheduled reminders.'}
          </span>
        </p>
        {notice && (
          <p role="status" className="rounded-tile bg-surface-alt p-3 text-sm">
            {notice}
          </p>
        )}
      </Section>

      <Section title="Offline content">
        <p className="text-sm text-muted">Download chapters so you can read them without internet. Bookmarks, notes and progress always work offline.</p>
        <Link to="/offline" className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-line bg-surface-alt px-4 text-sm font-semibold text-accent transition-colors hover:border-accent">
          <CloudDownload size={18} strokeWidth={1.75} aria-hidden /> Manage offline content
        </Link>
      </Section>

      <Section title="Data">
        <div className="flex flex-col">
          <button
            type="button"
            disabled={overall.read === 0 && !progress.state.last}
            onClick={() => setConfirm('progress')}
            className="min-h-11 w-full px-1 text-left text-sm font-semibold text-danger disabled:opacity-50"
          >
            Reset reading progress
            <span className="block text-xs font-normal text-muted">
              {overall.read} of {overall.total} verses marked as read.
            </span>
          </button>
          <div className="my-2 border-t border-line" />
          <button type="button" onClick={() => setConfirm('settings')} className="min-h-11 w-full px-1 text-left text-sm font-semibold text-danger">
            Reset settings
            <span className="block text-xs font-normal text-muted">Restore every setting above to its default.</span>
          </button>
        </div>
      </Section>

      <Section title="About">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm">{APP_NAME} · Version</span>
          <span className="font-mono text-xs tabular-nums text-muted">{APP_VERSION}</span>
        </div>
        <div>
          <h3 className="font-sans text-xs font-medium uppercase tracking-wider text-muted">Data source</h3>
          <p className="text-sm">
            <a href={DATA_SOURCE.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-accent">
              {DATA_SOURCE.name} <ExternalLink size={12} aria-hidden />
            </a>
          </p>
          <p className="mt-1 text-xs text-muted">{DATA_SOURCE.license}</p>
        </div>
        <div>
          <h3 className="font-sans text-xs font-medium uppercase tracking-wider text-muted">Gujarati translation</h3>
          <p className="text-sm text-muted">{TRANSLATION_SERVICE.note}</p>
        </div>
        <div>
          <h3 className="font-sans text-xs font-medium uppercase tracking-wider text-muted">Credits</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
            {attributionLines(AUDIO_SOURCE.padded).map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </div>
      </Section>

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
        message="Theme, font sizes, languages and reminders return to their defaults. Your bookmarks, notes and progress are kept."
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
