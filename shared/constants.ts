// Central configuration shared by both apps: API endpoints, validated dataset
// counts, cache versions and every persisted storage key.

import { SOURCE_VERSE_OFFSET } from './numbering.ts';

export const APP_NAME = 'Gita Saarthi';
export const APP_VERSION = '1.1.0';
export const API_BASE_URL = 'https://vedicscriptures.github.io';
export const MYMEMORY_URL = 'https://api.mymemory.translated.net/get';
/** The app's own chanting library (GitHub Pages), laid out as `CC/VVV.mp3` in Gita Press numbering. */
export const AUDIO_LIBRARY_BASE_URL = 'https://dhyey1908.github.io/gita-saarthi-audio';
/** Older public recordings from gita/gita, laid out as `{chapter}/{verse}.mp3` in the API's numbering. Kept for reference. */
export const RECITATION_BASE_URL = 'https://raw.githubusercontent.com/gita/gita/main/data/verse_recitation';

/**
 * Verses per chapter in the Gita Press (Gorakhpur) numbering: 18 chapters, 700 verses.
 * Chapter 13 has 34 here; the API counts Arjuna's unnumbered opening question as a 35th
 * (see numbering.ts, which translates between the two).
 */
export const CHAPTER_VERSE_COUNTS: readonly number[] = [
  47, 72, 43, 42, 29, 47, 30, 28, 34, 42, 55, 20, 34, 27, 20, 24, 28, 78,
];
export const TOTAL_CHAPTERS = CHAPTER_VERSE_COUNTS.length;
export const TOTAL_VERSES = CHAPTER_VERSE_COUNTS.reduce((a, b) => a + b, 0);

/** Bump when the shape of stored verses changes; older rows are purged on init. */
/** 2: verses are stored in Gita Press numbering (chapter 13 has 34 verses). */
export const CONTENT_VERSION = 2;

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
  // Chapters whose numbering differs from the source get their own keys, so Gujarati text saved under the old numbering is never shown on the wrong verse.
  return `${STORAGE_KEYS.gujaratiPrefix}${chapter}_${verse}${SOURCE_VERSE_OFFSET[chapter] ? '_gp' : ''}`;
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

/** About how much the whole hosted chanting library takes on a device (700 recordings), for the "Download all audio" label. */
export const AUDIO_LIBRARY_APPROX_BYTES = 99_000_000;
