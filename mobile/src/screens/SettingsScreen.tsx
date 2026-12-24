import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Linking, View } from 'react-native';
import { Text } from '../theme/Text.tsx';
import { Bell, BellOff, CloudDownload, ExternalLink } from 'lucide-react-native';
import type { AppSettings, FontSize, ThemePreference, TranslationLanguage } from '@shared/types.ts';
import { APP_NAME, APP_VERSION } from '@shared/constants.ts';
import { FONT_SIZES, FONT_SIZE_LABEL, THEME_LABEL, THEME_PREFERENCES } from '@shared/settings.ts';
import { clampTime, formatReminderTime } from '@shared/reminders.ts';
import { DATA_SOURCE, TRANSLATION_SERVICE, attributionLines } from '@shared/about.ts';
import { AUDIO_SOURCE } from '../lib/audioLibrary.ts';
import { overallProgress } from '@shared/progress.ts';
import { useProgress, useSettings } from '../hooks/useStore.ts';
import { useRootNav } from '../navigation/types.ts';
import { getReminderPermission, requestReminderPermission, sendTestReminder } from '../lib/notifications.ts';
import type { ReminderPermission } from '../lib/notifications.ts';
import { useTheme } from '../theme/ThemeContext.tsx';
import { FONT } from '../theme/fonts.ts';
import { BodyText, SanskritText } from '../components/VerseParts.tsx';
import { Button, Card, ConfirmDialog, Screen, Segmented, Select, Toggle, Txt } from '../components/ui.tsx';
import { Pressable } from 'react-native';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 4 }}>
      <Txt variant="label" accessibilityRole="header" style={{ paddingHorizontal: 4 }}>
        {title}
      </Txt>
      <Card style={{ gap: 16 }}>{children}</Card>
    </View>
  );
}

const FONT_OPTIONS = FONT_SIZES.map((v) => ({ value: v, label: FONT_SIZE_LABEL[v] }));
const LANG_OPTIONS: Array<{ value: TranslationLanguage; label: string }> = [
  { value: 'hi', label: 'Hindi' },
  { value: 'gu', label: 'Gujarati' },
  { value: 'en', label: 'English' },
];
const HOUR_OPTIONS = Array.from({ length: 24 }, (_, h) => ({ value: String(h), label: formatReminderTime(h, 0).replace(':00', '') }));

function minuteOptions(current: number) {
  const steps = Array.from({ length: 12 }, (_, i) => i * 5);
  if (!steps.includes(current)) steps.push(current);
  return steps.sort((a, b) => a - b).map((m) => ({ value: String(m), label: String(m).padStart(2, '0') }));
}

export default function SettingsScreen() {
  const nav = useRootNav();
  const { colors } = useTheme();
  const { settings, update, reset } = useSettings();
  const progress = useProgress();
  const [confirm, setConfirm] = useState<null | 'settings' | 'progress'>(null);
  const [permission, setPermission] = useState<ReminderPermission>('undetermined');
  const [notice, setNotice] = useState<string | null>(null);
  const overall = overallProgress(progress.state);

  useEffect(() => {
    void getReminderPermission().then(setPermission);
  }, []);

  const setVisible = (lang: TranslationLanguage, value: boolean) =>
    update({ visibleTranslations: { ...settings.visibleTranslations, [lang]: value } as AppSettings['visibleTranslations'] });

  const setNotifications = (patch: Partial<AppSettings['notifications']>) => update({ notifications: { ...settings.notifications, ...patch } });

  const toggleReminders = async (on: boolean) => {
    setNotice(null);
    if (!on) return setNotifications({ enabled: false });
    let status = await getReminderPermission();
    if (status !== 'granted') status = await requestReminderPermission();
    setPermission(status);
    if (status === 'granted') setNotifications({ enabled: true });
    else if (status !== 'denied') setNotice('Notifications were not allowed. Allow them in your device settings, then try again.');
  };

  const setTime = (hour: number, minute: number) => {
    const t = clampTime(hour, minute);
    setNotifications({ hour: t.hour, minute: t.minute });
  };

  const sendTest = async () => {
    const ok = await sendTestReminder();
    setNotice(ok ? 'A test notification will arrive in a couple of seconds.' : 'Could not show a notification.');
  };

  // The OS schedule itself is kept in sync by AppProvider whenever these settings change.
  const { enabled, hour, minute } = settings.notifications;

  return (
    <Screen style={{ gap: 24 }}>
      <Txt variant="muted" style={{ marginBottom: -8 }}>
        Changes apply immediately and are saved on this device.
      </Txt>

      <Section title="Appearance">
        <View style={{ gap: 8 }}>
          <Txt variant="body" style={{ fontSize: 16, fontWeight: '600' }}>
            Theme
          </Txt>
          <Segmented<ThemePreference> label="Theme" value={settings.theme} onChange={(theme) => update({ theme })} options={THEME_PREFERENCES.map((v) => ({ value: v, label: THEME_LABEL[v] }))} />
        </View>
        <View style={{ gap: 8 }}>
          <Txt variant="body" style={{ fontSize: 16, fontWeight: '600' }}>
            Sanskrit font size
          </Txt>
          <Segmented<FontSize> label="Sanskrit font size" value={settings.sanskritFontSize} onChange={(sanskritFontSize) => update({ sanskritFontSize })} options={FONT_OPTIONS} />
        </View>
        <View style={{ gap: 8 }}>
          <Txt variant="body" style={{ fontSize: 16, fontWeight: '600' }}>
            Translation font size
          </Txt>
          <Segmented<FontSize> label="Translation font size" value={settings.translationFontSize} onChange={(translationFontSize) => update({ translationFontSize })} options={FONT_OPTIONS} />
        </View>
        <View style={{ borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, borderRadius: 10, padding: 8, gap: 4, alignItems: 'center' }}>
          <Txt variant="tiny">Live preview</Txt>
          <SanskritText size={18}>कर्मण्येवाधिकारस्ते मा फलेषु कदाचन ।</SanskritText>
          {settings.showTransliteration ? <Text style={{ color: colors.textSecondary, fontStyle: 'italic', fontSize: 12 }}>karmaṇyevādhikāraste mā phaleṣu kadācana</Text> : null}
          <BodyText muted size={12} lang="hi">
            तेरा कर्म करने में ही अधिकार है, फलों में कभी नहीं।
          </BodyText>
        </View>
      </Section>

      <Section title="Reading">
        <View style={{ gap: 8 }}>
          <Txt variant="body" style={{ fontSize: 16, fontWeight: '600' }}>
            Preferred translation language
          </Txt>
          <Segmented<TranslationLanguage> label="Preferred translation language" value={settings.preferredLanguage} onChange={(preferredLanguage) => update({ preferredLanguage })} options={LANG_OPTIONS} />
          <Txt variant="tiny">Shown first on each verse, on the daily shloka and on share cards.</Txt>
        </View>
        <View>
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
        </View>
        <Txt variant="tiny">At least one translation stays visible.</Txt>
      </Section>

      <Section title="Daily reminder">
        <Toggle
          checked={enabled && permission === 'granted'}
          onChange={(v) => void toggleReminders(v)}
          label="Remind me to read today’s shloka"
          description={`Notification at ${formatReminderTime(hour, minute)}`}
        />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Select label="Hour" value={String(hour)} options={HOUR_OPTIONS} onChange={(v) => setTime(Number(v), minute)} />
          </View>
          <View style={{ flex: 1 }}>
            <Select label="Minute" value={String(minute)} options={minuteOptions(minute)} onChange={(v) => setTime(hour, Number(v))} />
          </View>
        </View>
        {permission === 'granted' ? (
          <Button variant="secondary" icon={Bell} onPress={() => void sendTest()} style={{ alignSelf: 'flex-start' }}>
            Send test
          </Button>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
          {permission === 'denied' ? <BellOff size={14} color={colors.textSecondary} style={{ marginTop: 2 }} /> : <Bell size={14} color={colors.textSecondary} style={{ marginTop: 2 }} />}
          <Txt variant="tiny" style={{ flex: 1 }}>
            {permission === 'denied'
              ? 'Notifications are blocked for this app in your device settings.'
              : 'A reminder is scheduled on your device every day at the time above, even when the app is closed. Tap it to open the shloka of the day.'}
          </Txt>
        </View>
        {permission === 'denied' ? (
          <Button variant="secondary" onPress={() => void Linking.openSettings()} style={{ alignSelf: 'flex-start' }}>
            Open device settings
          </Button>
        ) : null}
        {notice ? (
          <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: 10, padding: 12 }} accessibilityRole="alert">
            <Txt variant="small">{notice}</Txt>
          </View>
        ) : null}
      </Section>

      <Section title="Offline content">
        <Txt variant="muted">Download chapters so you can read them without internet. Bookmarks, notes and progress always work offline.</Txt>
        <Button variant="secondary" icon={CloudDownload} onPress={() => nav.navigate('Offline')}>
          Manage offline content
        </Button>
      </Section>

      <Section title="Data">
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: overall.read === 0 && !progress.state.last }}
          disabled={overall.read === 0 && !progress.state.last}
          onPress={() => setConfirm('progress')}
          style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 4, opacity: overall.read === 0 && !progress.state.last ? 0.5 : 1 }}
        >
          <Text style={{ color: colors.danger, fontSize: 14, fontWeight: '600' }}>Reset reading progress</Text>
          <Txt variant="muted">
            {overall.read} of {overall.total} verses marked as read.
          </Txt>
        </Pressable>
        <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginVertical: -4 }} />
        <Pressable accessibilityRole="button" onPress={() => setConfirm('settings')} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 }}>
          <Text style={{ color: colors.danger, fontSize: 14, fontWeight: '600' }}>Reset settings</Text>
          <Txt variant="muted">Restore every setting above to its default.</Txt>
        </Pressable>
      </Section>

      <Section title="About">
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Txt variant="body">{APP_NAME} · Version</Txt>
          <Text style={{ color: colors.textSecondary, fontSize: 12, fontFamily: FONT.mono }}>{APP_VERSION}</Text>
        </View>
        <View style={{ gap: 2 }}>
          <Txt variant="label">Data source</Txt>
          <Button variant="ghost" icon={ExternalLink} onPress={() => void Linking.openURL(DATA_SOURCE.url)} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }}>
            {DATA_SOURCE.name}
          </Button>
          <Txt variant="tiny">{DATA_SOURCE.license}</Txt>
        </View>
        <View style={{ gap: 2 }}>
          <Txt variant="label">Gujarati translation</Txt>
          <Txt variant="muted">{TRANSLATION_SERVICE.note}</Txt>
        </View>
        <View style={{ gap: 4 }}>
          <Txt variant="label">Credits</Txt>
          {attributionLines(AUDIO_SOURCE.padded).map((l) => (
            <Txt key={l} variant="muted">
              • {l}
            </Txt>
          ))}
        </View>
      </Section>

      <ConfirmDialog
        open={confirm === 'progress'}
        title="Reset reading progress?"
        message="All verses will be marked unread and “Continue reading” will start over. Bookmarks and notes are not affected. This cannot be undone."
        confirmLabel="Reset progress"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          progress.reset();
          setConfirm(null);
        }}
      />
      <ConfirmDialog
        open={confirm === 'settings'}
        title="Reset settings?"
        message="Theme, font sizes, languages and reminders return to their defaults. Your bookmarks, notes and progress are kept."
        confirmLabel="Reset settings"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          reset();
          setConfirm(null);
        }}
      />
    </Screen>
  );
}
