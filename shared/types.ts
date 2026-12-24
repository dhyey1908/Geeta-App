// Shared domain types for the Gita Saarthi mobile and web apps.
// Keep this file free of platform imports (React, React Native, DOM-only APIs).

export interface Meaning {
  en: string;
  hi: string;
}

export interface Summary {
  en: string;
  hi: string;
}

export interface Chapter {
  chapter_number: number;
  verses_count: number;
  name: string;
  translation: string;
  transliteration: string;
  meaning: Meaning;
  summary: Summary;
}

/** One author block inside an API verse response. Which fields exist varies per author. */
export interface CommentaryOrTranslation {
  author: string;
  et?: string; // English text
  ht?: string; // Hindi text
  ec?: string; // English commentary
  hc?: string; // Hindi commentary
  sc?: string; // Sanskrit commentary
}

export type AuthorKey =
  | 'tej' | 'siva' | 'purohit' | 'chinmay' | 'san' | 'adi' | 'gambir' | 'madhav'
  | 'anand' | 'rams' | 'raman' | 'abhinav' | 'sankar' | 'jaya' | 'vallabh' | 'ms'
  | 'srid' | 'dhan' | 'venkat' | 'puru' | 'neel' | 'prabhu';

export type Verse = {
  _id: string;
  chapter: number;
  verse: number;
  slok: string;
  transliteration: string;
} & { [K in AuthorKey]?: CommentaryOrTranslation };

export interface VerseRef {
  chapter: number;
  verse: number;
}

export interface Bookmark {
  chapter: number;
  verse: number;
  /** Epoch milliseconds when the bookmark was created. */
  timestamp: number;
  /** Snapshot of the Sanskrit text so bookmarks list works offline. */
  slok?: string;
}

export interface Note {
  id: string;
  chapter: number;
  verse: number;
  text: string;
  createdAt: number;
  updatedAt: number;
}

/** Legacy shape kept for compatibility: chapter number -> completed verse numbers. */
export interface ReadingProgress {
  [chapterNumber: number]: number[];
}

export interface LastRead extends VerseRef {
  at: number;
}

export interface ProgressState {
  version: 1;
  /** Chapter number (string key) -> sorted unique list of verses marked as read. */
  completed: Record<string, number[]>;
  last: LastRead | null;
  /** Local dates (YYYY-MM-DD, ascending) on which the reader opened or finished a verse; drives the streak. */
  days?: string[];
}

export type ThemeName = 'light' | 'dark' | 'sepia';
export type ThemePreference = ThemeName | 'system';
export type FontSize = 'sm' | 'base' | 'lg' | 'xl';
export type TranslationLanguage = 'hi' | 'gu' | 'en';

export interface NotificationPreferences {
  enabled: boolean;
  hour: number;
  minute: number;
}

export interface AppSettings {
  theme: ThemePreference;
  sanskritFontSize: FontSize;
  translationFontSize: FontSize;
  preferredLanguage: TranslationLanguage;
  /** Commentary section that is expanded by default on the verse screen. */
  commentaryAuthor: AuthorKey;
  showTransliteration: boolean;
  visibleTranslations: Record<TranslationLanguage, boolean>;
  notifications: NotificationPreferences;
}

export interface DailyShloka extends VerseRef {
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
}
