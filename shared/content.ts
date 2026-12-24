// Content access: chapters + verses with a persistent local store, request
// deduplication, retries, offline fallbacks and a resumable chapter downloader.
//
// Licensing note: verse text is fetched on demand from the public API and stored
// ONLY in the user's own device/browser storage to enable offline reading. Nothing
// is bundled into the app binary or redistributed.

import type { Chapter, Verse } from './types.ts';
import type { KeyValueStore } from './storage.ts';
import { readJSON } from './storage.ts';
import { renumberVerseMarker, sourceVerseCount, toSourceVerse } from './numbering.ts';
import { isSkippedVerseText, primaryTranslation } from './verseContent.ts';
import {
  API_BASE_URL,
  CHAPTER_VERSE_COUNTS,
  CONTENT_VERSION,
  DOWNLOAD_CONCURRENCY,
  NETWORK_TIMEOUT_MS,
  STORAGE_KEYS,
  TOTAL_CHAPTERS,
  isValidVerseRef,
} from './constants.ts';

/** Large-dataset store implemented per platform (SQLite on mobile, IndexedDB on web). */
export interface ContentStore {
  init(): Promise<void>;
  getVerse(chapter: number, verse: number): Promise<Verse | null>;
  putVerses(verses: Verse[]): Promise<void>;
  /** Number of stored (current-version) verses per chapter. */
  countByChapter(): Promise<Record<number, number>>;
  listVerseNumbers(chapter: number): Promise<number[]>;
  deleteChapter(chapter: number): Promise<void>;
  clearAll(): Promise<void>;
  getUsage(): Promise<{ verses: number; bytes: number }>;
  /** Visit every stored verse in small batches (keeps memory flat while indexing). */
  forEachVerse(visit: (verse: Verse) => void): Promise<void>;
}

export type ContentErrorCode = 'offline' | 'http' | 'invalid';

export class ContentError extends Error {
  code: ContentErrorCode;
  constructor(code: ContentErrorCode, message: string) {
    super(message);
    this.name = 'ContentError';
    this.code = code;
  }
}

/**
 * A source verse in app (Gita Press) numbering: the verse number and the verse marker printed at the end
 * of the Sanskrit and transliteration ("||१३-३||") are rewritten so they agree with the number on screen.
 */
export function toAppVerse(data: Verse, chapter: number, verse: number, sourceVerse: number): Verse {
  if (verse === sourceVerse) return data;
  const out: Verse = {
    ...data,
    verse,
    _id: `BG${chapter}.${verse}`,
    slok: renumberVerseMarker(data.slok, chapter, sourceVerse, verse),
    transliteration: typeof data.transliteration === 'string' ? renumberVerseMarker(data.transliteration, chapter, sourceVerse, verse) : data.transliteration,
  };
  const iast = (data as { iast?: unknown }).iast;
  if (typeof iast === 'string') (out as { iast?: string }).iast = renumberVerseMarker(iast, chapter, sourceVerse, verse);
  return out;
}

export function isVerse(value: unknown): value is Verse {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return typeof v.chapter === 'number' && typeof v.verse === 'number' && typeof v.slok === 'string' && v.slok.length > 0;
}

/** Structural validation of the /chapters payload (18 sequential chapters with positive counts). */
export function validateChapters(data: unknown): Chapter[] | null {
  if (!Array.isArray(data) || data.length !== TOTAL_CHAPTERS) return null;
  for (let i = 0; i < data.length; i++) {
    const c = data[i] as Partial<Chapter> | null;
    if (!c || c.chapter_number !== i + 1) return null;
    if (typeof c.verses_count !== 'number' || !Number.isInteger(c.verses_count) || c.verses_count <= 0) return null;
    if (typeof c.name !== 'string' || !c.meaning || !c.summary) return null;
  }
  return data as Chapter[];
}

/** Chapter titles where the source differs from the name Gita Press gives the chapter. */
export const CHAPTER_NAME_OVERRIDES: Readonly<Record<number, Pick<Chapter, 'name' | 'translation' | 'transliteration'>>> = {
  1: { name: 'अर्जुनविषादयोग', translation: 'Arjuna Vishada Yoga', transliteration: 'Arjun Viṣhād Yog' }, // one spelling (the source mixes Visada / Vishada)
  6: { name: 'आत्मसंयमयोगः', translation: 'Atma Sanyama Yoga', transliteration: 'Ātma Saṁyama Yog' },
};

/** The chapter list in the app's (Gita Press) numbering and titles, whatever the source says. */
const fixTypos = (s: string) => s.replace(/\bof the of\b/giu, 'of the');

const fixHindiTypos = (text: unknown): string => (typeof text === 'string' ? text.replace(/विशाद/gu, 'विषाद') : (text as string));

export function normalizeChapters(chapters: readonly Chapter[]): Chapter[] {
  return chapters.map((c, i) => ({
    ...c,
    ...CHAPTER_NAME_OVERRIDES[c.chapter_number],
    summary: { ...c.summary, en: fixTypos(c.summary.en), hi: fixHindiTypos(c.summary.hi) },
    meaning: { ...c.meaning, en: fixTypos(c.meaning.en), hi: fixHindiTypos(c.meaning.hi) },
    verses_count: CHAPTER_VERSE_COUNTS[i] ?? c.verses_count,
  }));
}

/** True when the source's verse counts equal the validated constants (allowing for the source's own numbering). */
export function matchesKnownCounts(chapters: readonly Chapter[]): boolean {
  return chapters.every((c, i) => c.verses_count === sourceVerseCount(i + 1, CHAPTER_VERSE_COUNTS[i]));
}

interface ChaptersCacheEntry {
  version: number;
  savedAt: number;
  chapters: Chapter[];
}

export interface ContentServiceOptions {
  store: ContentStore;
  kv: KeyValueStore;
  fetchFn?: typeof fetch;
  baseUrl?: string;
  sleep?: (ms: number) => Promise<void>;
  /** Called after a verse has been written to the store (search index hook). */
  onVerseStored?: (verse: Verse) => void;
  retryBaseMs?: number;
}

export interface ContentService {
  store: ContentStore;
  getChapters(): Promise<Chapter[]>;
  refreshChapters(): Promise<Chapter[] | null>;
  getChapter(chapter: number): Promise<Chapter>;
  getVerse(chapter: number, verse: number): Promise<Verse>;
  /** Cached/downloaded copy only; never touches the network. */
  getStoredVerse(chapter: number, verse: number): Promise<Verse | null>;
  /** Always hits the network (with retry) and stores the result. Used by downloads. */
  fetchAndStore(chapter: number, verse: number): Promise<Verse>;
}

export function createContentService(options: ContentServiceOptions): ContentService {
  const { store, kv } = options;
  const baseUrl = options.baseUrl ?? API_BASE_URL;
  const fetchFn = options.fetchFn ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const retryBaseMs = options.retryBaseMs ?? 500;

  const inflightVerses = new Map<string, Promise<Verse>>();
  let chaptersPromise: Promise<Chapter[]> | null = null;

  async function fetchJSON(path: string): Promise<unknown> {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), NETWORK_TIMEOUT_MS) : null;
    let res: Response;
    try {
      res = await fetchFn(`${baseUrl}${path}`, controller ? { signal: controller.signal } : undefined);
    } catch {
      throw new ContentError('offline', 'Could not reach the Gita service. Check your internet connection.');
    } finally {
      if (timer) clearTimeout(timer);
    }
    if (!res.ok) throw new ContentError('http', `The Gita service returned status ${res.status}.`);
    try {
      return await res.json();
    } catch {
      throw new ContentError('invalid', 'The Gita service returned an unreadable response.');
    }
  }

  async function readChaptersCache(): Promise<Chapter[] | null> {
    const raw = (await readJSON(kv, STORAGE_KEYS.chaptersCache)) as ChaptersCacheEntry | null;
    if (!raw || raw.version !== CONTENT_VERSION) return null;
    const valid = validateChapters(raw.chapters);
    return valid ? normalizeChapters(valid) : null;
  }

  async function downloadChapters(): Promise<Chapter[]> {
    const fetched = validateChapters(await fetchJSON('/chapters'));
    if (!fetched) throw new ContentError('invalid', 'The chapter list from the Gita service was not in the expected format.');
    if (!matchesKnownCounts(fetched)) console.warn('[content] API verse counts differ from the validated dataset');
    const data = normalizeChapters(fetched);
    const entry: ChaptersCacheEntry = { version: CONTENT_VERSION, savedAt: Date.now(), chapters: data };
    try {
      await kv.setItem(STORAGE_KEYS.chaptersCache, JSON.stringify(entry));
    } catch (err) {
      console.warn('[content] could not cache chapters', err);
    }
    return data;
  }

  async function getChapters(): Promise<Chapter[]> {
    if (!chaptersPromise) {
      chaptersPromise = (async () => {
        const cached = await readChaptersCache();
        if (cached) return cached; // static data: cache-first, refreshed in the background
        return downloadChapters();
      })().catch((err) => {
        chaptersPromise = null; // allow retry after a failure
        throw err;
      });
    }
    return chaptersPromise;
  }

  async function refreshChapters(): Promise<Chapter[] | null> {
    try {
      const fresh = await downloadChapters();
      chaptersPromise = Promise.resolve(fresh);
      return fresh;
    } catch {
      return null; // refresh is best-effort
    }
  }

  async function getChapter(chapter: number): Promise<Chapter> {
    const chapters = await getChapters();
    const found = chapters.find((c) => c.chapter_number === chapter);
    if (!found) throw new ContentError('invalid', `Chapter ${chapter} was not found.`);
    return found;
  }

  async function getStoredVerse(chapter: number, verse: number): Promise<Verse | null> {
    try {
      return await store.getVerse(chapter, verse);
    } catch (err) {
      console.warn('[content] store read failed', err);
      return null;
    }
  }

  async function storeVerse(verse: Verse): Promise<void> {
    try {
      await store.putVerses([verse]);
      options.onVerseStored?.(verse);
    } catch (err) {
      console.warn('[content] store write failed', err);
    }
  }

  async function fetchAndStore(chapter: number, verse: number): Promise<Verse> {
    if (!isValidVerseRef(chapter, verse)) throw new ContentError('invalid', `Verse ${chapter}.${verse} does not exist.`);
    const key = `${chapter}.${verse}`;
    const existing = inflightVerses.get(key);
    if (existing) return existing;
    const promise = (async () => {
      let lastError: unknown;
      for (let attempt = 0; attempt < 3; attempt++) {
        if (attempt > 0) await sleep(retryBaseMs * 2 ** (attempt - 1));
        try {
          const sourceVerse = toSourceVerse(chapter, verse);
          const data = await fetchJSON(`/slok/${chapter}/${sourceVerse}`);
          if (!isVerse(data) || data.chapter !== chapter || data.verse !== sourceVerse) {
            throw new ContentError('invalid', `The response for verse ${key} was not in the expected format.`);
          }
          const appVerse = toAppVerse(data, chapter, verse, sourceVerse);
          await storeVerse(appVerse);
          return appVerse;
        } catch (err) {
          lastError = err;
          // 4xx / malformed responses will not improve on retry.
          if (err instanceof ContentError && err.code !== 'offline' && !(err.code === 'http' && /status 5/.test(err.message))) break;
        }
      }
      throw lastError;
    })().finally(() => {
      inflightVerses.delete(key);
    });
    inflightVerses.set(key, promise);
    return promise;
  }

  /**
   * When no Hindi translator wrote anything for this verse (12.3 and 12.18 in the source), the next verse's
   * Hindi translation is used and labelled with both numbers: those verses are one sentence in the original.
   */
  async function withBorrowedMeaning(data: Verse): Promise<Verse> {
    const skipped = typeof data.rams?.ht === 'string' && isSkippedVerseText(data.rams.ht);
    if (!skipped || primaryTranslation(data, 'hi') || !isValidVerseRef(data.chapter, data.verse + 1)) return data;
    try {
      const next = (await getStoredVerse(data.chapter, data.verse + 1)) ?? (await fetchAndStore(data.chapter, data.verse + 1));
      const raw = next.rams?.ht;
      if (typeof raw !== 'string' || isSkippedVerseText(raw)) return data;
      const marked = raw.replace(/^(\s*[।|]{1,2}\s*)(\d+)\.(\d+)(\s*[।|]{1,2})/u, `$1${data.chapter}.${data.verse} -- $2.$3$4`);
      return { ...data, rams: { author: next.rams?.author ?? 'Swami Ramsukhdas', ...data.rams, ht: marked } };
    } catch {
      return data;
    }
  }

  async function getVerse(chapter: number, verse: number): Promise<Verse> {
    const stored = await getStoredVerse(chapter, verse);
    if (stored) return withBorrowedMeaning(stored);
    try {
      return await withBorrowedMeaning(await fetchAndStore(chapter, verse));
    } catch (err) {
      if (err instanceof ContentError && err.code === 'offline') {
        throw new ContentError('offline', 'You are offline and this verse has not been downloaded yet. Download the chapter from Settings → Offline content.');
      }
      throw err;
    }
  }

  return { store, getChapters, refreshChapters, getChapter, getVerse, getStoredVerse, fetchAndStore };
}

// ---------------------------------------------------------------------------
// Download manager
// ---------------------------------------------------------------------------

export interface ChapterDownloadProgress {
  done: number;
  total: number;
}

export interface DownloadState {
  running: boolean;
  /** Chapter currently downloading, if any. */
  chapter: number | null;
  /** Live progress for chapters that were downloaded in this session. */
  progress: Record<number, ChapterDownloadProgress>;
  /** Stored verse count per chapter (including verses cached by reading). */
  available: Record<number, number>;
  error: string | null;
  cancelling: boolean;
  usage: { verses: number; bytes: number };
}

export interface DownloadManager {
  getState(): DownloadState;
  subscribe(listener: () => void): () => void;
  refresh(): Promise<void>;
  downloadChapter(chapter: number): Promise<void>;
  downloadAll(): Promise<void>;
  cancel(): void;
  deleteChapter(chapter: number): Promise<void>;
  clearAll(): Promise<void>;
}

export function chapterStatus(available: number, total: number): 'none' | 'partial' | 'complete' {
  if (available <= 0) return 'none';
  return available >= total ? 'complete' : 'partial';
}

export interface DownloadManagerOptions {
  counts?: readonly number[];
  concurrency?: number;
  /** Lets the app drop deleted verses from derived data such as the search index. */
  onChapterDeleted?: (chapter: number) => void;
  onCleared?: () => void;
}

export function createDownloadManager(content: ContentService, options: DownloadManagerOptions = {}): DownloadManager {
  const counts = options.counts ?? CHAPTER_VERSE_COUNTS;
  const concurrency = options.concurrency ?? DOWNLOAD_CONCURRENCY;
  const store = content.store;
  let state: DownloadState = {
    running: false,
    chapter: null,
    progress: {},
    available: {},
    error: null,
    cancelling: false,
    usage: { verses: 0, bytes: 0 },
  };
  let cancelRequested = false;
  let current: Promise<void> | null = null;
  const listeners = new Set<() => void>();

  const set = (patch: Partial<DownloadState>) => {
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  };

  async function refresh(): Promise<void> {
    const [available, usage] = await Promise.all([store.countByChapter(), store.getUsage()]);
    set({ available, usage });
  }

  async function downloadOne(chapter: number): Promise<{ failed: number; offline: boolean }> {
    const total = counts[chapter - 1];
    const have = new Set(await store.listVerseNumbers(chapter));
    const missing: number[] = [];
    for (let v = 1; v <= total; v++) if (!have.has(v)) missing.push(v);

    let done = total - missing.length;
    set({ chapter, progress: { ...state.progress, [chapter]: { done, total } } });

    let failed = 0;
    let offline = false;
    let cursor = 0;
    const worker = async () => {
      while (!cancelRequested && !offline) {
        const verse = missing[cursor++];
        if (verse === undefined) return;
        try {
          await content.fetchAndStore(chapter, verse);
          done++;
          set({ progress: { ...state.progress, [chapter]: { done, total } } });
        } catch (err) {
          failed++;
          if (err instanceof ContentError && err.code === 'offline') offline = true;
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(concurrency, missing.length) }, worker));
    return { failed, offline };
  }

  function run(chapters: number[]): Promise<void> {
    // Avoid duplicate downloads: a second request joins the running one.
    if (current) return current;
    cancelRequested = false;
    set({ running: true, error: null, cancelling: false });
    current = (async () => {
      let failedTotal = 0;
      let wentOffline = false;
      try {
        for (const chapter of chapters) {
          if (cancelRequested) break;
          const result = await downloadOne(chapter);
          failedTotal += result.failed;
          await refresh();
          if (result.offline) {
            wentOffline = true;
            break;
          }
        }
        let error: string | null = null;
        if (wentOffline) error = 'You went offline. Progress is saved; tap download again to resume.';
        else if (failedTotal > 0) error = `${failedTotal} verse${failedTotal === 1 ? '' : 's'} could not be downloaded. Tap download again to resume.`;
        set({ error });
      } catch (err) {
        set({ error: err instanceof Error ? err.message : 'Download failed.' });
      } finally {
        set({ running: false, chapter: null, cancelling: false });
        current = null;
      }
    })();
    return current;
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    refresh,
    downloadChapter: (chapter) => (isValidVerseRef(chapter, 1, counts) ? run([chapter]) : Promise.resolve()),
    async downloadAll() {
      await refresh();
      const pending = counts
        .map((total, i) => ({ chapter: i + 1, total }))
        .filter(({ chapter, total }) => (state.available[chapter] ?? 0) < total)
        .map(({ chapter }) => chapter);
      if (pending.length === 0) return;
      return run(pending);
    },
    cancel() {
      if (!current) return;
      cancelRequested = true;
      set({ cancelling: true });
    },
    async deleteChapter(chapter) {
      if (state.running) return;
      await store.deleteChapter(chapter);
      options.onChapterDeleted?.(chapter);
      const progress = { ...state.progress };
      delete progress[chapter];
      set({ progress });
      await refresh();
    },
    async clearAll() {
      if (state.running) return;
      await store.clearAll();
      options.onCleared?.();
      set({ progress: {}, error: null });
      await refresh();
    },
  };
}
