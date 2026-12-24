import type { LastRead, ProgressState } from './types.ts';
import type { KeyValueStore, PersistedStore } from './storage.ts';
import { createPersistedStore } from './storage.ts';
import { CHAPTER_VERSE_COUNTS, STORAGE_KEYS, isValidVerseRef } from './constants.ts';

export const EMPTY_PROGRESS: ProgressState = { version: 1, completed: {}, last: null };

export function migrateProgress(raw: unknown, counts: readonly number[] = CHAPTER_VERSE_COUNTS): ProgressState {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_PROGRESS, completed: {} };
  const r = raw as Record<string, unknown>;
  // Accept both the new shape ({completed, last}) and the legacy ReadingProgress map.
  const completedSource = (r.completed && typeof r.completed === 'object' ? r.completed : r) as Record<string, unknown>;
  const completed: Record<string, number[]> = {};
  for (let c = 1; c <= counts.length; c++) {
    const list = completedSource[String(c)];
    if (!Array.isArray(list)) continue;
    const valid = [...new Set(list.filter((v): v is number => typeof v === 'number' && isValidVerseRef(c, v, counts)))];
    if (valid.length > 0) completed[String(c)] = valid.sort((a, b) => a - b);
  }
  let last: LastRead | null = null;
  const l = r.last as Record<string, unknown> | null | undefined;
  if (l && typeof l.chapter === 'number' && typeof l.verse === 'number' && isValidVerseRef(l.chapter, l.verse, counts)) {
    last = { chapter: l.chapter, verse: l.verse, at: typeof l.at === 'number' ? l.at : 0 };
  }
  return { version: 1, completed, last };
}

export function isRead(state: ProgressState, chapter: number, verse: number): boolean {
  return state.completed[String(chapter)]?.includes(verse) ?? false;
}

export function markRead(
  state: ProgressState,
  chapter: number,
  verse: number,
  counts: readonly number[] = CHAPTER_VERSE_COUNTS,
): ProgressState {
  if (!isValidVerseRef(chapter, verse, counts) || isRead(state, chapter, verse)) return state;
  const list = [...(state.completed[String(chapter)] ?? []), verse].sort((a, b) => a - b);
  return { ...state, completed: { ...state.completed, [String(chapter)]: list } };
}

export function unmarkRead(state: ProgressState, chapter: number, verse: number): ProgressState {
  if (!isRead(state, chapter, verse)) return state;
  const list = (state.completed[String(chapter)] ?? []).filter((v) => v !== verse);
  const completed = { ...state.completed };
  if (list.length === 0) delete completed[String(chapter)];
  else completed[String(chapter)] = list;
  return { ...state, completed };
}

export function setLastRead(
  state: ProgressState,
  chapter: number,
  verse: number,
  now: number = Date.now(),
  counts: readonly number[] = CHAPTER_VERSE_COUNTS,
): ProgressState {
  if (!isValidVerseRef(chapter, verse, counts)) return state;
  if (state.last && state.last.chapter === chapter && state.last.verse === verse) return state;
  return { ...state, last: { chapter, verse, at: now } };
}

export interface ChapterProgress {
  chapter: number;
  read: number;
  total: number;
  /** 0-100, rounded down so a chapter is only "100" when truly complete. */
  percent: number;
  complete: boolean;
}

export function chapterProgress(
  state: ProgressState,
  chapter: number,
  counts: readonly number[] = CHAPTER_VERSE_COUNTS,
): ChapterProgress {
  const total = counts[chapter - 1] ?? 0;
  const read = Math.min(state.completed[String(chapter)]?.length ?? 0, total);
  return { chapter, read, total, percent: total === 0 ? 0 : Math.floor((read / total) * 100), complete: total > 0 && read >= total };
}

export interface OverallProgress {
  read: number;
  total: number;
  percent: number;
  completedChapters: number;
  totalChapters: number;
}

export function overallProgress(state: ProgressState, counts: readonly number[] = CHAPTER_VERSE_COUNTS): OverallProgress {
  let read = 0;
  let total = 0;
  let completedChapters = 0;
  for (let c = 1; c <= counts.length; c++) {
    const p = chapterProgress(state, c, counts);
    read += p.read;
    total += p.total;
    if (p.complete) completedChapters++;
  }
  return {
    read,
    total,
    percent: total === 0 ? 0 : Math.floor((read / total) * 100),
    completedChapters,
    totalChapters: counts.length,
  };
}

/**
 * Where "Continue reading" should go: the last visited verse, or the next one
 * if the last visited verse was already marked as read.
 */
export function continueTarget(
  state: ProgressState,
  counts: readonly number[] = CHAPTER_VERSE_COUNTS,
): { chapter: number; verse: number; atEnd: boolean } | null {
  const last = state.last;
  if (!last) return null;
  if (!isRead(state, last.chapter, last.verse)) return { chapter: last.chapter, verse: last.verse, atEnd: false };
  const inChapter = counts[last.chapter - 1];
  if (last.verse < inChapter) return { chapter: last.chapter, verse: last.verse + 1, atEnd: false };
  if (last.chapter < counts.length) return { chapter: last.chapter + 1, verse: 1, atEnd: false };
  return { chapter: last.chapter, verse: last.verse, atEnd: true };
}

export type ProgressStore = PersistedStore<ProgressState>;

export function createProgressStore(kv: KeyValueStore): ProgressStore {
  return createPersistedStore<ProgressState>({
    key: STORAGE_KEYS.progress,
    kv,
    defaults: () => ({ version: 1, completed: {}, last: null }),
    migrate: (raw) => migrateProgress(raw),
  });
}
