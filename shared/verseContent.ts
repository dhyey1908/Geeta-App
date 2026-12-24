import type { AuthorKey, TranslationLanguage, Verse } from './types.ts';
import { AUTHORS, SOURCE_AUTHOR_KEYS, SOURCE_FIELDS, fieldMeta } from './authors.ts';
import type { ApiField, ContentKind, ContentLang } from './authors.ts';
import { stripVerseMarker } from './text.ts';

export interface ContentEntry {
  /** Unique within a verse, e.g. "siva:et". */
  id: string;
  authorKey: AuthorKey;
  authorName: string;
  field: ApiField;
  kind: ContentKind;
  lang: ContentLang;
  text: string;
  /** True when the field is an English/Hindi rendering of a commentary rather than of the verse. */
  isRenderingOfCommentary: boolean;
}

const COMMENTARY_ORDER: readonly AuthorKey[] = SOURCE_AUTHOR_KEYS;

/** Every non-empty text block the app uses (see SOURCE_FIELDS), classified. Everything else is ignored. */
export function extractEntries(verse: Verse): ContentEntry[] {
  const entries: ContentEntry[] = [];
  for (const key of SOURCE_AUTHOR_KEYS) {
    const block = verse[key];
    if (!block) continue;
    for (const field of SOURCE_FIELDS[key] ?? []) {
      const raw = block[field];
      if (typeof raw !== 'string') continue;
      const text = stripVerseMarker(raw);
      if (!text) continue;
      const meta = fieldMeta(key, field);
      entries.push({
        id: `${key}:${field}`,
        authorKey: key,
        authorName: AUTHORS[key].name,
        field,
        kind: meta.kind,
        lang: meta.lang,
        text,
        isRenderingOfCommentary: (field === 'ht' || field === 'et') && meta.kind === 'commentary',
      });
    }
  }
  return entries;
}

export function getTranslations(verse: Verse): ContentEntry[] {
  return extractEntries(verse).filter((e) => e.kind === 'translation');
}

function commentaryRank(key: AuthorKey): number {
  const i = COMMENTARY_ORDER.indexOf(key);
  return i === -1 ? 99 : i;
}

export function getCommentaries(verse: Verse): ContentEntry[] {
  return extractEntries(verse)
    .filter((e) => e.kind === 'commentary')
    .sort((a, b) => commentaryRank(a.authorKey) - commentaryRank(b.authorKey));
}

export interface CommentaryAuthorGroup {
  authorKey: AuthorKey;
  authorName: string;
  entries: ContentEntry[];
  languages: ContentLang[];
}

/** Commentaries grouped by author; only authors with real content for this verse appear. */
export function getCommentaryGroups(verse: Verse): CommentaryAuthorGroup[] {
  const groups = new Map<AuthorKey, CommentaryAuthorGroup>();
  for (const entry of getCommentaries(verse)) {
    let group = groups.get(entry.authorKey);
    if (!group) {
      group = { authorKey: entry.authorKey, authorName: entry.authorName, entries: [], languages: [] };
      groups.set(entry.authorKey, group);
    }
    group.entries.push(entry);
    if (!group.languages.includes(entry.lang)) group.languages.push(entry.lang);
  }
  return [...groups.values()];
}

/** The Hindi or English translation of the verse, or null when there is none. */
export function primaryTranslation(verse: Verse, lang: 'hi' | 'en'): ContentEntry | null {
  return getTranslations(verse).find((e) => e.lang === lang) ?? null;
}

/** Hindi source text that the Gujarati machine translation is derived from. */
export function gujaratiSource(verse: Verse): string {
  return primaryTranslation(verse, 'hi')?.text ?? '';
}

export function isTranslationLanguage(value: unknown): value is TranslationLanguage {
  return value === 'hi' || value === 'gu' || value === 'en';
}

export type { ContentKind, ContentLang };
