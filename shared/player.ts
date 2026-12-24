// Pure logic behind the chanting audio player, shared by web and mobile so it is tested once:
// where the recordings live, how to step between shlokas, what happens when one ends and how
// times are shown. Playing the sound itself is platform code (HTMLAudioElement / expo-audio).

import { AUDIO_LIBRARY_BASE_URL, RECITATION_BASE_URL, TOTAL_CHAPTERS, isValidVerseRef, verseCount } from './constants.ts';
import { toSourceVerse } from './numbering.ts';

// ---- Where the recordings are ----

/** A host of per-verse MP3 files. `padded` selects the library layout `02/047.mp3` over `2/47.mp3`. */
export interface AudioSource {
  baseUrl: string;
  padded: boolean;
}

/** The public gita/gita recordings (not used by default any more). */
export const PUBLIC_AUDIO_SOURCE: AudioSource = { baseUrl: RECITATION_BASE_URL, padded: false };

/** The app's own library, built from the Bhagavad-Gita_Audio dataset and hosted on GitHub Pages. */
export const DEFAULT_AUDIO_SOURCE: AudioSource = { baseUrl: AUDIO_LIBRARY_BASE_URL, padded: true };

/**
 * The configured audio host. A custom base URL (set with VITE_AUDIO_BASE_URL on web or
 * EXPO_PUBLIC_AUDIO_BASE_URL on mobile) points at the library produced by scripts/audio/build_audio.py,
 * which uses the padded `CC/VVV.mp3` layout. Without one, the hosted library above is used.
 */
export function resolveAudioSource(customBaseUrl?: string | null): AudioSource {
  const base = (customBaseUrl ?? '').trim().replace(/\/+$/u, '');
  if (!/^https?:\/\//iu.test(base)) return DEFAULT_AUDIO_SOURCE;
  return { baseUrl: base, padded: true };
}

/**
 * `02/047.mp3` (padded) or `2/47.mp3`, or null when the reference is not a real verse.
 * The padded library is built in the app's numbering. The public gita/gita recordings use the
 * source numbering (chapter 13 has an extra opening verse there), so the plain layout translates.
 */
export function audioPath(chapter: number, verse: number, padded: boolean): string | null {
  if (!isValidVerseRef(chapter, verse)) return null;
  return padded ? `${String(chapter).padStart(2, '0')}/${String(verse).padStart(3, '0')}.mp3` : `${chapter}/${toSourceVerse(chapter, verse)}.mp3`;
}

export function audioUrlFor(chapter: number, verse: number, source: AudioSource = DEFAULT_AUDIO_SOURCE): string | null {
  const path = audioPath(chapter, verse, source.padded);
  return path ? `${source.baseUrl.replace(/\/+$/u, '')}/${path}` : null;
}

// ---- Speed, repeat, stepping ----

export const PLAYER_RATES = [0.75, 1, 1.25, 1.5] as const;
export type PlayerRate = (typeof PLAYER_RATES)[number];
export const DEFAULT_RATE: PlayerRate = 1;

export function rateLabel(rate: number): string {
  return `${rate}x`;
}

/** Nearest allowed rate, so a stored or tampered value can never reach the player. */
export function normalizeRate(rate: unknown): PlayerRate {
  if (typeof rate !== 'number' || !Number.isFinite(rate)) return DEFAULT_RATE;
  return PLAYER_RATES.reduce((best, r) => (Math.abs(r - rate) < Math.abs(best - rate) ? r : best), DEFAULT_RATE);
}

export interface VerseRef {
  chapter: number;
  verse: number;
}

/** The verse before or after this one. Crosses chapter boundaries only when asked to. */
export function neighbourVerse(chapter: number, verse: number, dir: 1 | -1, crossChapters = true): VerseRef | null {
  if (!isValidVerseRef(chapter, verse)) return null;
  const next = verse + dir;
  if (next >= 1 && next <= verseCount(chapter)) return { chapter, verse: next };
  if (!crossChapters) return null;
  const nextChapter = chapter + dir;
  if (nextChapter < 1 || nextChapter > TOTAL_CHAPTERS) return null;
  return { chapter: nextChapter, verse: dir === 1 ? 1 : verseCount(nextChapter) };
}

export type RepeatMode = 'off' | 'one';

export type EndAction = { type: 'repeat' } | { type: 'next'; chapter: number; verse: number } | { type: 'stop' };

/**
 * What to do when a recording finishes: repeat it, continue to the next shloka of the same chapter
 * (automatic chapter playback), or stop. Repeating wins over continuing.
 */
export function actionAfterEnd(opts: { repeat: RepeatMode; autoNext: boolean; chapter: number; verse: number }): EndAction {
  if (opts.repeat === 'one') return { type: 'repeat' };
  if (opts.autoNext) {
    const next = neighbourVerse(opts.chapter, opts.verse, 1, false);
    if (next) return { type: 'next', ...next };
  }
  return { type: 'stop' };
}

// ---- Display ----

/** 75.4 → "1:15"; unknown or negative durations show as "0:00". */
export function formatClock(seconds: number | null | undefined): string {
  const total = typeof seconds === 'number' && Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** Progress 0..1 from position and duration; 0 until the duration is known. */
export function progressRatio(position: number, duration: number): number {
  if (!(duration > 0) || !(position > 0)) return 0;
  return Math.min(1, position / duration);
}

/** A byte count for the downloads list. */
export function formatBytes(bytes: number): string {
  if (!(bytes > 0)) return '0 MB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`;
}

// ---- Playing the next shloka after navigation ----

/**
 * The verse screen unmounts when the app moves to the next shloka, which would cut the audio.
 * Automatic playback therefore leaves a one-shot request here that the next verse screen consumes
 * and starts playing at once. Requests for any other verse, or older than a few seconds, are ignored.
 */
let pending: { chapter: number; verse: number; at: number } | null = null;
const PENDING_TTL_MS = 8000;

export function requestAutoplay(chapter: number, verse: number, now: number = Date.now()): void {
  pending = { chapter, verse, at: now };
}

export function consumeAutoplay(chapter: number, verse: number, now: number = Date.now()): boolean {
  const p = pending;
  pending = null;
  return !!p && p.chapter === chapter && p.verse === verse && now - p.at <= PENDING_TTL_MS;
}

/** Player options that outlive a single verse screen, so speed, repeat and auto-play carry over when stepping through shlokas. */
export interface PlayerPrefs {
  rate: PlayerRate;
  repeat: RepeatMode;
  autoNext: boolean;
}

export const DEFAULT_PLAYER_PREFS: PlayerPrefs = { rate: DEFAULT_RATE, repeat: 'off', autoNext: false };

/** In-memory store for PlayerPrefs with subscribe/get, usable with React's useSyncExternalStore on both platforms. */
export function createPrefsStore(initial: PlayerPrefs = DEFAULT_PLAYER_PREFS) {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: (): PlayerPrefs => value,
    set(patch: Partial<PlayerPrefs>): void {
      const next: PlayerPrefs = {
        rate: patch.rate === undefined ? value.rate : normalizeRate(patch.rate),
        repeat: patch.repeat === undefined ? value.repeat : patch.repeat === 'one' ? 'one' : 'off',
        autoNext: patch.autoNext === undefined ? value.autoNext : !!patch.autoNext,
      };
      if (next.rate === value.rate && next.repeat === value.repeat && next.autoNext === value.autoNext) return;
      value = next;
      listeners.forEach((l) => l());
    },
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const playerPrefs = createPrefsStore();
