import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Image, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { VerseRef } from '@shared/types.ts';
import { localDateKey } from '@shared/daily.ts';
import { THEMES } from '@shared/theme.ts';
import { initServices, kv, loadDailyShloka } from '../services/index.ts';
import { useSettings } from '../hooks/useStore.ts';
import { DAILY_NOTIFICATION_TYPE, cancelDailyReminder, configureNotificationHandler, getReminderPermission, scheduleDailyReminder } from '../lib/notifications.ts';
import { navigationRef, whenNavigationReady } from '../navigation/ref.ts';
import ShareSheet from '../components/ShareSheet.tsx';

interface AppContextValue {
  openShare: (ref: VerseRef) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>');
  return ctx;
}

configureNotificationHandler();

/** Keeps the OS-scheduled daily reminder in sync with the saved setting. */
function useReminderSync() {
  const { settings } = useSettings();
  const { enabled, hour, minute } = settings.notifications;
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!enabled) return cancelDailyReminder();
      if ((await getReminderPermission()) !== 'granted') return;
      if (!cancelled) await scheduleDailyReminder(hour, minute);
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, hour, minute]);
}

/** Opens the shloka of the day when the user taps the reminder notification. */
function useNotificationTap() {
  const response = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!response) return;
    const request = response.notification.request;
    const marker = `${request.identifier}:${response.notification.date}`;
    if (handled.current === marker) return;
    if (request.content.data?.type !== DAILY_NOTIFICATION_TYPE) return;
    if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    handled.current = marker;
    void loadDailyShloka(kv, localDateKey()).then((daily) => {
      whenNavigationReady(() => navigationRef.navigate('Verse', { chapter: daily.chapter, verse: daily.verse }));
    });
  }, [response]);
}

function Effects() {
  useReminderSync();
  useNotificationTap();
  return null;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [sharing, setSharing] = useState<VerseRef | null>(null);

  useEffect(() => {
    let cancelled = false;
    initServices()
      .catch((err) => console.error('[init] failed', err))
      .finally(() => !cancelled && setReady(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo<AppContextValue>(() => ({ openShare: setSharing }), []);

  if (!ready) {
    return (
      <View accessibilityLabel="Loading" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: THEMES.dark.colors.bg }}>
        <Image source={require('../../assets/logo-full.png')} style={{ width: 120, height: 120, borderRadius: 28 }} accessibilityIgnoresInvertColors />
      </View>
    );
  }

  return (
    <AppContext.Provider value={value}>
      <Effects />
      {children}
      {sharing ? <ShareSheet verseRef={sharing} onClose={() => setSharing(null)} /> : null}
    </AppContext.Provider>
  );
}
