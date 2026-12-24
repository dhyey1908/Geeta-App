// Global search: chapter metadata, verse references (2.47), topics and a local
// verse index built from content already on the device (downloaded or read).
// The index is kept in memory and updated incrementally, so a query never
// triggers network requests.

import type { Chapter, Verse } from './types.ts';
import { CHAPTER_VERSE_COUNTS, SEARCH_HISTORY_LIMIT, STORAGE_KEYS, TOTAL_CHAPTERS, isValidVerseRef } from './constants.ts';
import { makeSnippet, normalizeText, toAsciiDigits, tokenize } from './text.ts';
import { getTranslations } from './verseContent.ts';
import { TOPICS } from './topics.ts';
import type { Topic } from './topics.ts';
import type { KeyValueStore } from './storage.ts';
import { readJSON } from './storage.ts';

export type SearchLang = 'all' | 'sa' | 'tr' | 'hi' | 'gu' | 'en';

export const SEARCH_LANG_LABEL: Record<SearchLang, string> = {
  all: 'All',
  sa: 'Sanskrit',
  tr: 'Roman',
  hi: 'Hindi',
  gu: 'Gujarati',
  en: 'English',
};

type FieldKey = 'sa' | 'tr' | 'hi' | 'gu' | 'en';
const FIELD_WEIGHT: Record<FieldKey, number> = { sa: 5, tr: 4, hi: 3, gu: 3, en: 3 };
const FIELD_ORDER: FieldKey[] = ['sa', 'tr', 'en', 'hi', 'gu'];

export interface SearchRecord {
  chapter: number;
  verse: number;
  raw: Record<FieldKey, string>;
}

interface IndexedRecord extends SearchRecord {
  norm: Record<FieldKey, string>;
}

export function buildSearchRecord(verse: Verse, gujarati?: string): SearchRecord {
  const translations = getTranslations(verse);
  const join = (lang: 'hi' | 'en') =>
    translations
      .filter((t) => t.lang === lang)
      .map((t) => t.text)
      .join(' \n ');
  return {
    chapter: verse.chapter,
    verse: verse.verse,
    raw: {
      sa: verse.slok ?? '',
      tr: verse.transliteration ?? '',
      hi: join('hi'),
      en: join('en'),
      gu: gujarati ?? '',
    },
  };
}

function indexRecord(record: SearchRecord): IndexedRecord {
  return {
    ...record,
    norm: {
      sa: normalizeText(record.raw.sa),
      tr: normalizeText(record.raw.tr),
      hi: normalizeText(record.raw.hi),
      en: normalizeText(record.raw.en),
      gu: normalizeText(record.raw.gu),
    },
  };
}

export interface SearchIndex {
  add(verse: Verse): void;
  setGujarati(chapter: number, verse: number, text: string): void;
  has(chapter: number, verse: number): boolean;
  size(): number;
  /** Number of indexed verses per chapter (to explain partial coverage in the UI). */
  coverage(): Record<number, number>;
  clear(): void;
  removeChapter(chapter: number): void;
  records(): IndexedRecord[];
  subscribe(listener: () => void): () => void;
  version(): number;
}

export function createSearchIndex(): SearchIndex {
  const map = new Map<string, IndexedRecord>();
  const pendingGu = new Map<string, string>();
  const listeners = new Set<() => void>();
  let version = 0;
  const bump = () => {
    version++;
    listeners.forEach((l) => l());
  };
  const keyOf = (c: number, v: number) => `${c}.${v}`;

  return {
    add(verse) {
      const key = keyOf(verse.chapter, verse.verse);
      const existingGu = map.get(key)?.raw.gu ?? pendingGu.get(key) ?? '';
      map.set(key, indexRecord(buildSearchRecord(verse, existingGu)));
      pendingGu.delete(key);
      bump();
    },
    setGujarati(chapter, verse, text) {
      const key = keyOf(chapter, verse);
      const rec = map.get(key);
      if (rec) {
        map.set(key, indexRecord({ chapter, verse, raw: { ...rec.raw, gu: text } }));
        bump();
      } else {
        pendingGu.set(key, text);
      }
    },
    has: (c, v) => map.has(keyOf(c, v)),
    size: () => map.size,
    coverage() {
      const out: Record<number, number> = {};
      for (const r of map.values()) out[r.chapter] = (out[r.chapter] ?? 0) + 1;
      return out;
    },
    clear() {
      map.clear();
      pendingGu.clear();
      bump();
    },
    removeChapter(chapter) {
      for (const key of [...map.keys()]) if (key.startsWith(`${chapter}.`)) map.delete(key);
      bump();
    },
    records: () => [...map.values()],
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    version: () => version,
  };
}

// ---------------------------------------------------------------------------

/** Parse "2.47", "2:47", "2 47", "ch 2 v 47", "chapter 2 verse 47", Devanagari digits... */
export function parseVerseReference(query: string): { chapter: number; verse: number } | null {
  const q = toAsciiDigits(query).toLowerCase().trim();
  const m =
    /^(?:ch(?:apter)?\.?\s*)?(\d{1,2})\s*(?:[.:,\-/]|\s+v(?:erse|s)?\.?\s*|\s+)\s*(\d{1,3})$/.exec(q) ??
    /^(\d{1,2})\s*[.:]\s*(\d{1,3})$/.exec(q);
  if (!m) return null;
  const chapter = Number(m[1]);
  const verse = Number(m[2]);
  return isValidVerseRef(chapter, verse) ? { chapter, verse } : null;
}

export interface SearchOptions {
  chapter: number | null;
  lang: SearchLang;
  maxVerses?: number;
}

export interface ChapterHit {
  chapter: Chapter;
  score: number;
}

export interface TopicHit {
  topic: Topic;
  score: number;
}

export interface VerseHit {
  chapter: number;
  verse: number;
  score: number;
  slok: string;
  /** Field the best snippet came from. */
  field: FieldKey;
  snippet: string;
}

export interface SearchResults {
  query: string;
  tokens: string[];
  reference: { chapter: number; verse: number } | null;
  chapters: ChapterHit[];
  topics: TopicHit[];
  verses: VerseHit[];
  /** True when more verses matched than were returned. */
  truncated: boolean;
}

export const EMPTY_RESULTS: SearchResults = {
  query: '',
  tokens: [],
  reference: null,
  chapters: [],
  topics: [],
  verses: [],
  truncated: false,
};

function chapterHaystack(c: Chapter): string {
  return normalizeText(
    [c.chapter_number, `chapter ${c.chapter_number}`, c.name, c.translation, c.transliteration, c.meaning.en, c.meaning.hi].join(' '),
  );
}

function topicHaystack(t: Topic): string {
  return normalizeText([t.title, t.titleHi, t.summary, t.keywords.join(' ')].join(' '));
}

export function search(
  query: string,
  index: SearchIndex,
  chapters: readonly Chapter[],
  options: SearchOptions,
  topics: readonly Topic[] = TOPICS,
): SearchResults {
  const trimmed = query.trim();
  const tokens = tokenize(trimmed);
  if (tokens.length === 0) return { ...EMPTY_RESULTS, query: trimmed };
  const maxVerses = options.maxVerses ?? 100;

  const reference = parseVerseReference(trimmed);

  const chapterHits: ChapterHit[] = [];
  if (options.lang === 'all') {
    for (const c of chapters) {
      if (options.chapter && c.chapter_number !== options.chapter) continue;
      const hay = chapterHaystack(c);
      if (tokens.every((t) => hay.includes(t))) {
        const exact = tokens.length === 1 && tokens[0] === String(c.chapter_number);
        chapterHits.push({ chapter: c, score: exact ? 100 : 10 });
      }
    }
    chapterHits.sort((a, b) => b.score - a.score || a.chapter.chapter_number - b.chapter.chapter_number);
  }

  const topicHits: TopicHit[] = [];
  if (options.lang === 'all' && !options.chapter) {
    for (const t of topics) {
      const hay = topicHaystack(t);
      if (tokens.every((tok) => hay.includes(tok))) {
        const title = normalizeText(`${t.title} ${t.titleHi}`);
        topicHits.push({ topic: t, score: tokens.every((tok) => title.includes(tok)) ? 20 : 8 });
      }
    }
    topicHits.sort((a, b) => b.score - a.score);
  }

  const fields: FieldKey[] =
    options.lang === 'all' ? FIELD_ORDER : options.lang === 'sa' ? ['sa'] : options.lang === 'tr' ? ['tr'] : [options.lang];

  const hits: VerseHit[] = [];
  for (const rec of index.records()) {
    if (options.chapter && rec.chapter !== options.chapter) continue;
    let score = 0;
    let bestField: FieldKey | null = null;
    let bestScore = -1;
    let allMatched = true;
    for (const token of tokens) {
      let tokenScore = 0;
      for (const f of fields) {
        if (rec.norm[f].includes(token)) {
          tokenScore += FIELD_WEIGHT[f];
          if (FIELD_WEIGHT[f] > bestScore) {
            bestScore = FIELD_WEIGHT[f];
            bestField = f;
          }
        }
      }
      if (tokenScore === 0) {
        allMatched = false;
        break;
      }
      score += tokenScore;
    }
    if (!allMatched || !bestField) continue;
    if (reference && rec.chapter === reference.chapter && rec.verse === reference.verse) score += 1000;
    hits.push({
      chapter: rec.chapter,
      verse: rec.verse,
      score,
      slok: rec.raw.sa,
      field: bestField,
      snippet: makeSnippet(rec.raw[bestField], tokens),
    });
  }
  hits.sort((a, b) => b.score - a.score || a.chapter - b.chapter || a.verse - b.verse);

  return {
    query: trimmed,
    tokens,
    reference,
    chapters: chapterHits,
    topics: topicHits,
    verses: hits.slice(0, maxVerses),
    truncated: hits.length > maxVerses,
  };
}

// ---------------------------------------------------------------------------
// Search history
// ---------------------------------------------------------------------------

export function pushSearchHistory(history: readonly string[], query: string, limit: number = SEARCH_HISTORY_LIMIT): string[] {
  const q = query.trim().replace(/\s+/g, ' ');
  if (q.length < 2) return [...history];
  const key = normalizeText(q);
  return [q, ...history.filter((h) => normalizeText(h) !== key)].slice(0, limit);
}

export async function loadSearchHistory(kv: KeyValueStore): Promise<string[]> {
  const raw = await readJSON(kv, STORAGE_KEYS.searchHistory);
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string').slice(0, SEARCH_HISTORY_LIMIT) : [];
}

export async function saveSearchHistory(kv: KeyValueStore, history: readonly string[]): Promise<void> {
  try {
    await kv.setItem(STORAGE_KEYS.searchHistory, JSON.stringify(history));
  } catch (err) {
    console.warn('[search] could not save history', err);
  }
}

export function chaptersMissingFromIndex(index: SearchIndex): number[] {
  const cov = index.coverage();
  const missing: number[] = [];
  for (let c = 1; c <= TOTAL_CHAPTERS; c++) if ((cov[c] ?? 0) < CHAPTER_VERSE_COUNTS[c - 1]) missing.push(c);
  return missing;
}
