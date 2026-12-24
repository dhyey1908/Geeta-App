import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { STORAGE_KEYS } from '@shared/constants.ts';
import { REMINDER_BODY, REMINDER_TITLE, clampTime } from '@shared/reminders.ts';
import { kv } from '../services/index.ts';

const CHANNEL_ID = 'daily-shloka';

/** Marker stored in the notification payload so a tap can open the shloka of the day. */
export const DAILY_NOTIFICATION_TYPE = 'daily-shloka';

export type ReminderPermission = 'granted' | 'denied' | 'undetermined';

/** Show the reminder as a normal banner if it ever fires while the app is open. */
export function configureNotificationHandler(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Daily shloka',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

export async function getReminderPermission(): Promise<ReminderPermission> {
  try {
    const res = await Notifications.getPermissionsAsync();
    if (res.granted) return 'granted';
    return res.canAskAgain ? 'undetermined' : 'denied';
  } catch {
    return 'denied';
  }
}

/** Ask for permission (shows the OS prompt the first time). */
export async function requestReminderPermission(): Promise<ReminderPermission> {
  try {
    await ensureChannel();
    const res = await Notifications.requestPermissionsAsync();
    if (res.granted) return 'granted';
    return res.canAskAgain ? 'undetermined' : 'denied';
  } catch {
    return 'denied';
  }
}

async function cancelStored(): Promise<void> {
  try {
    const id = await kv.getItem(STORAGE_KEYS.notificationId);
    if (id) await Notifications.cancelScheduledNotificationAsync(id);
  } catch {
    /* the notification may already be gone */
  }
  await kv.removeItem(STORAGE_KEYS.notificationId).catch(() => undefined);
}

/** Replace any existing daily reminder with one at the given local time. */
export async function scheduleDailyReminder(hour: number, minute: number): Promise<boolean> {
  try {
    await ensureChannel();
    await cancelStored();
    const t = clampTime(hour, minute);
    const id = await Notifications.scheduleNotificationAsync({
      content: { title: REMINDER_TITLE, body: REMINDER_BODY, data: { type: DAILY_NOTIFICATION_TYPE } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: t.hour, minute: t.minute, channelId: CHANNEL_ID },
    });
    await kv.setItem(STORAGE_KEYS.notificationId, id);
    return true;
  } catch (err) {
    console.warn('[notifications] could not schedule the reminder', err);
    return false;
  }
}

export async function cancelDailyReminder(): Promise<void> {
  await cancelStored();
}

/** Fire an immediate notification so the user can preview the reminder. */
export async function sendTestReminder(): Promise<boolean> {
  try {
    await ensureChannel();
    await Notifications.scheduleNotificationAsync({
      content: { title: REMINDER_TITLE, body: REMINDER_BODY, data: { type: DAILY_NOTIFICATION_TYPE } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 2, channelId: CHANNEL_ID },
    });
    return true;
  } catch (err) {
    console.warn('[notifications] test reminder failed', err);
    return false;
  }
}
