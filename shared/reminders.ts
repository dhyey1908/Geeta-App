// Pure helpers for daily reminders (the scheduling itself is platform specific).

export function clampTime(hour: number, minute: number): { hour: number; minute: number } {
  const h = Number.isFinite(hour) ? Math.min(23, Math.max(0, Math.trunc(hour))) : 8;
  const m = Number.isFinite(minute) ? Math.min(59, Math.max(0, Math.trunc(minute))) : 0;
  return { hour: h, minute: m };
}

/** "8:05 AM" style label (locale independent so tests are stable). */
export function formatReminderTime(hour: number, minute: number): string {
  const { hour: h, minute: m } = clampTime(hour, minute);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

/** "HH:MM" for <input type="time">. */
export function toTimeInputValue(hour: number, minute: number): string {
  const { hour: h, minute: m } = clampTime(hour, minute);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function parseTimeInput(value: string): { hour: number; minute: number } | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

/**
 * Web reminders only fire while the page is open. Returns true when the clock is
 * within an hour after the reminder time and it has not already fired today (so
 * opening the site late in the evening does not show a stale morning reminder).
 */
export function shouldFireWebReminder(
  now: Date,
  hour: number,
  minute: number,
  lastFiredDate: string | null,
  todayKey: string,
): boolean {
  if (lastFiredDate === todayKey) return false;
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  const elapsed = minutesNow - (hour * 60 + minute);
  return elapsed >= 0 && elapsed < 60;
}

export const REMINDER_TITLE = "Today's Gita shloka";
export const REMINDER_BODY = 'Take a quiet minute to read and reflect on today’s verse.';
