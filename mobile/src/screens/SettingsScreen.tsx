import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Linking, View } from 'react-native';
import { Text } from '../theme/Text.tsx';
import { Bell, BellOff, ChevronDown, ChevronRight } from 'lucide-react-native';
import type { AppSettings, FontSize, ThemePreference, TranslationLanguage } from '@shared/types.ts';
import { FONT_SIZES, FONT_SIZE_LABEL, THEME_LABEL, THEME_PREFERENCES } from '@shared/settings.ts';
import { clampTime, formatReminderTime } from '@shared/reminders.ts';
import { audioStore } from '../lib/audioLibrary.ts';
import { OFFLINE_DOWNLOADS } from '../lib/features.ts';
import { overallProgress } from '@shared/progress.ts';
import { useDownloads, useProgress, useSettings } from '../hooks/useStore.ts';
import { useRootNav } from '../navigation/types.ts';
import { getReminderPermission, requestReminderPermission, sendTestReminder } from '../lib/notifications.ts';
import type { ReminderPermission } from '../lib/notifications.ts';
import { useTheme } from '../theme/ThemeContext.tsx';
import { formatBytes } from '../components/common.tsx';
import { Button, ConfirmDialog, Screen, Segmented, Select, Toggle, Txt } from '../components/ui.tsx';
import { Pressable } from 'react-native';

function Section({ title, children }: { title: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Txt variant="label" accessibilityRole="header" style={{ paddingHorizontal: 4, textTransform: 'uppercase', letterSpacing: 0.5 }}>
        {title}
      </Txt>
      <View style={{ gap: 12, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: 14, paddingVertical: 12 }}>{children}</View>
    </View>
  );
}

/** A row that opens another screen or confirms a data change. */
function Row({ label, detail, danger, disabled, onPress, right }: { label: string; detail?: string; danger?: boolean; disabled?: boolean; onPress: () => void; right?: string }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: 14, paddingVertical: 8, opacity: disabled ? 0.5 : pressed ? 0.9 : 1 })}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ color: danger ? colors.danger : colors.text, fontSize: 16, fontWeight: '600' }}>{label}</Text>
        {detail ? <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{detail}</Text> : null}
      </View>
      {right ? <Text style={{ color: colors.textSecondary, fontSize: 14, fontWeight: '500' }}>{right}</Text> : null}
      <ChevronRight size={18} color={colors.textSecondary} />
    </Pressable>
  );
}

const FONT_OPTIONS = FONT_SIZES.map((v) => ({ value: v, label: FONT_SIZE_LABEL[v] }));
const LANG_OPTIONS: Array<{ value: TranslationLanguage; label: string }> = [
  { value: 'hi', label: 'हिन्दी' },
  { value: 'en', label: 'English' },
];
const LANG_NAME: Record<TranslationLanguage, string> = { hi: 'Hindi', gu: 'Gujarati', en: 'English' };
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
  const { state: dl } = useDownloads();
  const [audioBytes, setAudioBytes] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);
  const [confirm, setConfirm] = useState<null | 'settings' | 'progress'>(null);
  const [permission, setPermission] = useState<ReminderPermission>('undetermined');
  const [notice, setNotice] = useState<string | null>(null);
  const overall = overallProgress(progress.state);

  useEffect(() => {
    void getReminderPermission().then(setPermission);
    let live = true;
    if (OFFLINE_DOWNLOADS) void audioStore.usage().then((u) => live && setAudioBytes(u.bytes));
    return () => {
      live = false;
    };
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

  // One "Text size" control moves both sizes together; the two can still be set apart under "More reading options".
  const sizeIndex = FONT_SIZES.indexOf(settings.sanskritFontSize);
  const step = (d: number) => {
    const size = FONT_SIZES[Math.max(0, Math.min(FONT_SIZES.length - 1, sizeIndex + d))];
    update({ sanskritFontSize: size, translationFontSize: size });
  };
  const stepStyle = (off: boolean) => ({ width: 44, height: 44, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center' as const, justifyContent: 'center' as const, opacity: off ? 0.4 : 1 });

  return (
    <Screen style={{ gap: 24 }}>
      <Section title="Reading">
        <Txt variant="body" style={{ fontSize: 16, fontWeight: '600' }}>
          Theme
        </Txt>
        <Segmented<ThemePreference> label="Theme" value={settings.theme} onChange={(theme) => update({ theme })} options={THEME_PREFERENCES.map((v) => ({ value: v, label: THEME_LABEL[v] }))} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Txt variant="body" style={{ fontSize: 16, fontWeight: '600' }}>
            Text size
          </Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Smaller text" disabled={sizeIndex <= 0} onPress={() => step(-1)} style={stepStyle(sizeIndex <= 0)}>
              <Text style={{ color: colors.text, fontSize: 15 }}>A−</Text>
            </Pressable>
            <Text accessibilityLiveRegion="polite" style={{ width: 56, textAlign: 'center', color: colors.text, fontWeight: '700' }}>
              {FONT_SIZE_LABEL[settings.sanskritFontSize]}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Larger text" disabled={sizeIndex >= FONT_SIZES.length - 1} onPress={() => step(1)} style={stepStyle(sizeIndex >= FONT_SIZES.length - 1)}>
              <Text style={{ color: colors.text, fontSize: 20 }}>A+</Text>
            </Pressable>
          </View>
        </View>
        <Txt variant="body" style={{ fontSize: 16, fontWeight: '600' }}>
          Meaning language
        </Txt>
        <Segmented<TranslationLanguage> label="Meaning language" value={settings.preferredLanguage} onChange={(preferredLanguage) => update({ preferredLanguage })} options={LANG_OPTIONS} />

        <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 4 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: moreOpen }}
            onPress={() => setMoreOpen((v) => !v)}
            style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
          >
            <Text style={{ color: colors.accent, fontSize: 14, fontWeight: '600' }}>More reading options</Text>
            <View style={{ transform: [{ rotate: moreOpen ? '180deg' : '0deg' }] }}>
              <ChevronDown size={18} color={colors.accent} />
            </View>
          </Pressable>
          {moreOpen ? (
            <View style={{ gap: 8, paddingBottom: 4 }}>
              <Txt variant="small" style={{ fontWeight: '600' }}>
                Shloka size
              </Txt>
              <Segmented<FontSize> label="Shloka size" value={settings.sanskritFontSize} onChange={(sanskritFontSize) => update({ sanskritFontSize })} options={FONT_OPTIONS} />
              <Txt variant="small" style={{ fontWeight: '600' }}>
                Meaning size
              </Txt>
              <Segmented<FontSize> label="Meaning size" value={settings.translationFontSize} onChange={(translationFontSize) => update({ translationFontSize })} options={FONT_OPTIONS} />
              <Txt variant="small" style={{ fontWeight: '600' }}>
                Languages shown on each verse
              </Txt>
              {LANG_OPTIONS.map(({ value }) => (
                <Toggle
                  key={value}
                  checked={settings.visibleTranslations[value]}
                  onChange={(v) => setVisible(value, v)}
                  label={LANG_NAME[value]}
                  disabled={settings.visibleTranslations[value] && Object.values(settings.visibleTranslations).filter(Boolean).length === 1}
                />
              ))}
              <Txt variant="tiny">At least one language stays visible.</Txt>
            </View>
          ) : null}
        </View>
      </Section>

      <Section title="Daily reminder">
        <Toggle
          checked={enabled && permission === 'granted'}
          onChange={(v) => void toggleReminders(v)}
          label="Remind me to read"
          description={`At ${formatReminderTime(hour, minute)}`}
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
            Send a test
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

      {OFFLINE_DOWNLOADS ? (
        <View style={{ gap: 6 }}>
          <Txt variant="label" accessibilityRole="header" style={{ paddingHorizontal: 4, textTransform: 'uppercase', letterSpacing: 0.5 }}>
            Offline
          </Txt>
          <Row label="Downloads" right={formatBytes(dl.usage.bytes + audioBytes)} onPress={() => nav.navigate('Offline')} />
        </View>
      ) : null}

      <View style={{ gap: 8 }}>
        <Txt variant="label" accessibilityRole="header" style={{ paddingHorizontal: 4, textTransform: 'uppercase', letterSpacing: 0.5 }}>
          Data
        </Txt>
        <Row label="Reset reading progress" detail={`${overall.read} of ${overall.total} verses marked as read`} danger disabled={overall.read === 0 && !progress.state.last} onPress={() => setConfirm('progress')} />
        <Row label="Reset settings" danger onPress={() => setConfirm('settings')} />
      </View>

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
        message="Theme, text sizes, languages and the reminder return to their defaults. Your bookmarks, notes and progress are kept."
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
