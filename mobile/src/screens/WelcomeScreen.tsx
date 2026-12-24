import { useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { TranslationLanguage } from '@shared/types.ts';
import { APP_NAME } from '@shared/constants.ts';
import { kv } from '../services/index.ts';
import { useSettings } from '../hooks/useStore.ts';
import { getReminderPermission, requestReminderPermission } from '../lib/notifications.ts';
import type { RootStackParamList } from '../navigation/types.ts';
import { Text } from '../theme/Text.tsx';
import { useTheme } from '../theme/ThemeContext.tsx';
import { FONT } from '../theme/fonts.ts';

export const WELCOME_DONE_KEY = 'gs_welcome_done';

const LANGS: Array<{ id: TranslationLanguage; label: string }> = [
  { id: 'hi', label: 'हिन्दी' },
  { id: 'en', label: 'English' },
];
const TIMES = [
  { hour: 7, label: '7:00 am' },
  { hour: 13, label: '1:00 pm' },
  { hour: 21, label: '9:00 pm' },
];

type Props = NativeStackScreenProps<RootStackParamList, 'Welcome'>;

/** Shown once to a brand-new reader: meaning language, a daily reminder time, then on to Home. */
export default function WelcomeScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { settings, update } = useSettings();
  const [lang, setLang] = useState<TranslationLanguage>(settings.preferredLanguage);
  const [hour, setHour] = useState(7);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const finish = async () => {
    await kv.setItem(WELCOME_DONE_KEY, '1');
    navigation.reset({ index: 0, routes: [{ name: 'Tabs' }] });
  };

  const start = async () => {
    setBusy(true);
    setNote(null);
    let status = await getReminderPermission();
    if (status !== 'granted') status = await requestReminderPermission();
    const enabled = status === 'granted';
    update({ preferredLanguage: lang, notifications: { enabled, hour, minute: 0 } });
    if (!enabled) {
      setNote('Notifications were not allowed. You can turn them on later in Settings.');
      setTimeout(() => void finish(), 1800);
      return;
    }
    await finish();
  };

  const skip = async () => {
    setBusy(true);
    update({ preferredLanguage: lang, notifications: { ...settings.notifications, enabled: false } });
    await finish();
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ flexGrow: 1 }}>
      <View style={{ alignItems: 'center', gap: 6, backgroundColor: colors.heroDeep, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, paddingHorizontal: 24, paddingTop: 48, paddingBottom: 14 }}>
        <Image source={require('../../assets/logo-full.png')} accessibilityLabel={`${APP_NAME} logo: Krishna as charioteer above an open book`} style={{ width: 160, height: 160, borderRadius: 36 }} />
        <Text style={{ color: colors.onHero, fontSize: 27, lineHeight: 36, fontFamily: FONT.sanskrit }}>गीता सारथी</Text>
        <Text style={{ color: colors.gold, fontSize: 16 }}>One shloka every day</Text>
      </View>

      <View style={{ flex: 1, gap: 12, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 16 }}>
        <View style={{ gap: 10 }}>
          <Text accessibilityRole="header" style={{ color: colors.text, fontSize: 17, fontWeight: '600' }}>
            Read the meaning in
          </Text>
          {LANGS.map((l) => {
            const on = lang === l.id;
            return (
              <Pressable
                key={l.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                onPress={() => setLang(l.id)}
                style={{ height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 16, borderWidth: 2, borderColor: on ? colors.accent : colors.border, backgroundColor: on ? colors.accentSoft : colors.surface, paddingHorizontal: 18 }}
              >
                <Text style={{ color: colors.text, fontSize: 18, fontWeight: '600' }}>{l.label}</Text>
                <View style={{ width: 20, height: 20, borderRadius: 10, borderColor: on ? colors.accent : colors.outline, borderWidth: on ? 6 : 2 }} />
              </Pressable>
            );
          })}
        </View>

        <View style={{ gap: 10 }}>
          <Text accessibilityRole="header" style={{ color: colors.text, fontSize: 17, fontWeight: '600' }}>
            Remind me daily at
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {TIMES.map((t) => {
              const on = hour === t.hour;
              return (
                <Pressable
                  key={t.hour}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  onPress={() => setHour(t.hour)}
                  style={{ flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 1, borderColor: on ? colors.accent : colors.border, backgroundColor: on ? colors.accent : colors.surface }}
                >
                  <Text style={{ color: on ? colors.onAccent : colors.text, fontSize: 15, fontWeight: '600' }}>{t.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 18 }}>
          You will get a daily phone notification with the shloka. The first time, the app saves the text of all 700 verses on your phone (about 16 MB) so reading and search work offline.
        </Text>

        <View style={{ flex: 1 }} />
        {note ? (
          <View accessibilityRole="alert" style={{ borderRadius: 16, backgroundColor: colors.accentSoft, paddingHorizontal: 16, paddingVertical: 12 }}>
            <Text style={{ color: colors.text, fontSize: 14 }}>{note}</Text>
          </View>
        ) : null}
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => void start()} style={{ height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24, backgroundColor: colors.accent, opacity: busy ? 0.5 : 1 }}>
          <Text style={{ color: colors.onAccent, fontSize: 18, fontWeight: '700' }}>Start reading</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => void skip()} style={{ height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: colors.textSecondary, fontSize: 15, fontWeight: '600' }}>Skip the reminder</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
