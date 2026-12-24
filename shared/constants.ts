// Central configuration shared by both apps: API endpoints, validated dataset
// counts, cache versions and every persisted storage key.

export const APP_NAME = 'Geeta Slok';
export const APP_VERSION = '1.1.0';
export const API_BASE_URL = 'https://vedicscriptures.github.io';
export const MYMEMORY_URL = 'https://api.mymemory.translated.net/get';
/** Folder of per-verse chanting recordings, laid out as `{chapter}/{verse}.mp3`. Point this at your own hosting to move it. */
export const RECITATION_BASE_URL = 'https://raw.githubusercontent.com/gita/gita/main/data/verse_recitation';

/**
 * Verses per chapter. Verified against `${API_BASE_URL}/chapters` on 2026-12-01
 * (18 chapters, 701 verses). The runtime also validates the live API response
 * against these numbers and falls back to them if the response is malformed.
 */
export const CHAPTER_VERSE_COUNTS: readonly number[] = [
  47, 72, 43, 42, 29, 47, 30, 28, 34, 42, 55, 20, 35, 27, 20, 24, 28, 78,
];
export const TOTAL_CHAPTERS = CHAPTER_VERSE_COUNTS.length;
export const TOTAL_VERSES = CHAPTER_VERSE_COUNTS.reduce((a, b) => a + b, 0);

/** Bump when the shape of stored verses changes; older rows are purged on init. */
export const CONTENT_VERSION = 1;

export const NETWORK_TIMEOUT_MS = 15000;
export const DOWNLOAD_CONCURRENCY = 4;
export const SEARCH_HISTORY_LIMIT = 12;

export const STORAGE_KEYS = {
  settings: 'bg_settings_v1',
  bookmarks: 'bg_bookmarks_v1',
  notes: 'bg_notes_v1',
  progress: 'bg_progress_v1',
  dailyShloka: 'bg_daily_v1',
  searchHistory: 'bg_search_history_v1',
  chaptersCache: 'bg_chapters_v1',
  notificationId: 'bg_notification_id_v1',
  webReminderLastFired: 'bg_reminder_last_fired_v1',
  /** Pre-existing keys from earlier releases. Never rename: users have data under them. */
  legacyTheme: 'bg_theme',
  gujaratiPrefix: 'bg_gu_',
} as const;

export function gujaratiCacheKey(chapter: number, verse: number): string {
  return `${STORAGE_KEYS.gujaratiPrefix}${chapter}_${verse}`;
}

export function verseCount(chapter: number, counts: readonly number[] = CHAPTER_VERSE_COUNTS): number {
  return counts[chapter - 1] ?? 0;
}

export function isValidVerseRef(
  chapter: number,
  verse: number,
  counts: readonly number[] = CHAPTER_VERSE_COUNTS,
): boolean {
  return (
    Number.isInteger(chapter) &&
    Number.isInteger(verse) &&
    chapter >= 1 &&
    chapter <= counts.length &&
    verse >= 1 &&
    verse <= counts[chapter - 1]
  );
}
