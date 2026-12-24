import type { DailyShloka, VerseRef } from './types.ts';
import { CHAPTER_VERSE_COUNTS, TOTAL_VERSES, STORAGE_KEYS, isValidVerseRef } from './constants.ts';
import type { KeyValueStore } from './storage.ts';
import { readJSON } from './storage.ts';

/** Local calendar date as YYYY-MM-DD (the device's time zone, not UTC). */
export function localDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** FNV-1a 32-bit hash followed by a murmur3-style finalizer (FNV alone clusters on similar strings). */
function hash(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/** Map a 0-based flat verse index (0..700) to chapter/verse. */
export function indexToVerse(index: number, counts: readonly number[] = CHAPTER_VERSE_COUNTS): VerseRef {
  let remaining = ((index % TOTAL_VERSES) + TOTAL_VERSES) % TOTAL_VERSES;
  for (let c = 0; c < counts.length; c++) {
    if (remaining < counts[c]) return { chapter: c + 1, verse: remaining + 1 };
    remaining -= counts[c];
  }
  return { chapter: 1, verse: 1 };
}

export function verseToIndex(ref: VerseRef, counts: readonly number[] = CHAPTER_VERSE_COUNTS): number {
  let idx = 0;
  for (let c = 1; c < ref.chapter; c++) idx += counts[c - 1];
  return idx + ref.verse - 1;
}

/**
 * Deterministic pick for a calendar date. The same date gives the same shloka on
 * every device, which also lets notifications refer to it without a server.
 * If `previous` is given and equal, the next verse is used so two days never repeat.
 */
export function pickDailyVerse(dateKey: string, previous?: VerseRef | null): VerseRef {
  const index = hash(`geeta-slok:${dateKey}`) % TOTAL_VERSES;
  const pick = indexToVerse(index);
  if (previous && previous.chapter === pick.chapter && previous.verse === pick.verse) {
    return indexToVerse(index + 1);
  }
  return pick;
}

/** Return the stored selection if it is for `today`; otherwise pick (and report that it changed). */
export function resolveDailyShloka(
  stored: DailyShloka | null,
  today: string = localDateKey(),
): { shloka: DailyShloka; changed: boolean } {
  if (stored && stored.date === today && isValidVerseRef(stored.chapter, stored.verse)) {
    return { shloka: stored, changed: false };
  }
  const previous = stored && isValidVerseRef(stored.chapter, stored.verse) ? stored : null;
  const ref = pickDailyVerse(today, previous);
  return { shloka: { date: today, ...ref }, changed: true };
}

/** Load, validate and (if the date rolled over) refresh + persist the daily shloka. */
export async function loadDailyShloka(kv: KeyValueStore, today: string = localDateKey()): Promise<DailyShloka> {
  const raw = (await readJSON(kv, STORAGE_KEYS.dailyShloka)) as Partial<DailyShloka> | null;
  const stored: DailyShloka | null =
    raw && typeof raw.date === 'string' && typeof raw.chapter === 'number' && typeof raw.verse === 'number'
      ? { date: raw.date, chapter: raw.chapter, verse: raw.verse }
      : null;
  const { shloka, changed } = resolveDailyShloka(stored, today);
  if (changed) {
    try {
      await kv.setItem(STORAGE_KEYS.dailyShloka, JSON.stringify(shloka));
    } catch (err) {
      console.warn('[daily] could not persist daily shloka', err);
    }
  }
  return shloka;
}

/** Milliseconds until the next local midnight (used to refresh the card while the app stays open). */
export function msUntilNextDay(now: Date = new Date()): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 50);
  return next.getTime() - now.getTime();
}
