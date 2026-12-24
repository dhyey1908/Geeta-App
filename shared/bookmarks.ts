import type { Bookmark } from './types.ts';
import type { KeyValueStore, PersistedStore } from './storage.ts';
import { createPersistedStore } from './storage.ts';
import { STORAGE_KEYS, isValidVerseRef } from './constants.ts';
import { normalizeText } from './text.ts';

export interface BookmarksState {
  version: 1;
  items: Bookmark[];
}

export type BookmarkSort = 'newest' | 'oldest' | 'chapter';

export function migrateBookmarks(raw: unknown): BookmarksState {
  const source = Array.isArray(raw) ? raw : (raw as { items?: unknown } | null)?.items;
  const items: Bookmark[] = [];
  const seen = new Set<string>();
  if (Array.isArray(source)) {
    for (const entry of source) {
      if (!entry || typeof entry !== 'object') continue;
      const e = entry as Record<string, unknown>;
      if (typeof e.chapter !== 'number' || typeof e.verse !== 'number') continue;
      if (!isValidVerseRef(e.chapter, e.verse)) continue;
      const key = `${e.chapter}.${e.verse}`;
      if (seen.has(key)) continue; // never keep duplicates
      seen.add(key);
      items.push({
        chapter: e.chapter,
        verse: e.verse,
        timestamp: typeof e.timestamp === 'number' ? e.timestamp : 0,
        ...(typeof e.slok === 'string' ? { slok: e.slok } : {}),
      });
    }
  }
  return { version: 1, items };
}

export function isBookmarked(state: BookmarksState, chapter: number, verse: number): boolean {
  return state.items.some((b) => b.chapter === chapter && b.verse === verse);
}

export function addBookmark(
  state: BookmarksState,
  ref: { chapter: number; verse: number; slok?: string },
  now: number = Date.now(),
): BookmarksState {
  if (!isValidVerseRef(ref.chapter, ref.verse)) return state;
  if (isBookmarked(state, ref.chapter, ref.verse)) return state;
  const item: Bookmark = { chapter: ref.chapter, verse: ref.verse, timestamp: now, ...(ref.slok ? { slok: ref.slok } : {}) };
  return { ...state, items: [item, ...state.items] };
}

export function removeBookmark(state: BookmarksState, chapter: number, verse: number): BookmarksState {
  if (!isBookmarked(state, chapter, verse)) return state;
  return { ...state, items: state.items.filter((b) => !(b.chapter === chapter && b.verse === verse)) };
}

export function toggleBookmark(
  state: BookmarksState,
  ref: { chapter: number; verse: number; slok?: string },
  now: number = Date.now(),
): BookmarksState {
  return isBookmarked(state, ref.chapter, ref.verse)
    ? removeBookmark(state, ref.chapter, ref.verse)
    : addBookmark(state, ref, now);
}

export function sortBookmarks(items: readonly Bookmark[], mode: BookmarkSort): Bookmark[] {
  const copy = [...items];
  switch (mode) {
    case 'oldest':
      return copy.sort((a, b) => a.timestamp - b.timestamp);
    case 'chapter':
      return copy.sort((a, b) => a.chapter - b.chapter || a.verse - b.verse);
    default:
      return copy.sort((a, b) => b.timestamp - a.timestamp);
  }
}

/** Match on reference ("2.47", "chapter 2") or the saved Sanskrit text. */
export function filterBookmarks(items: readonly Bookmark[], query: string): Bookmark[] {
  const q = normalizeText(query);
  if (!q) return [...items];
  return items.filter((b) => {
    const hay = normalizeText(`${b.chapter}.${b.verse} chapter ${b.chapter} verse ${b.verse} ${b.slok ?? ''}`);
    return q.split(' ').every((t) => hay.includes(t));
  });
}

export type BookmarksStore = PersistedStore<BookmarksState>;

export function createBookmarksStore(kv: KeyValueStore): BookmarksStore {
  return createPersistedStore<BookmarksState>({
    key: STORAGE_KEYS.bookmarks,
    kv,
    defaults: () => ({ version: 1, items: [] }),
    migrate: migrateBookmarks,
  });
}
