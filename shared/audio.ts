// Text-to-speech helpers shared by both apps. The actual speaking is platform
// specific (expo-speech on mobile, speechSynthesis on web); everything that
// decides WHAT is spoken and WITH WHICH voice lives here so it is tested once.

import type { TranslationLanguage, Verse } from './types.ts';
import { RECITATION_BASE_URL } from './constants.ts';
import { audioUrlFor } from './player.ts';
import { primaryTranslation } from './verseContent.ts';
import { cleanSourceText } from './text.ts';

/** What can be read aloud: the Sanskrit verse or a translation. Commentaries are never spoken. */
export type SpeechSource = 'sa' | TranslationLanguage;
export type SpeechSpeed = 'slow' | 'normal';

export const SPEECH_SOURCES: readonly SpeechSource[] = ['sa', 'hi', 'gu', 'en'];

export const SPEECH_SOURCE_LABEL: Record<SpeechSource, string> = {
  sa: 'Sanskrit',
  hi: 'Hindi',
  gu: 'Gujarati',
  en: 'English',
};

export const SPEECH_RATE: Record<SpeechSpeed, number> = { slow: 0.7, normal: 0.95 };

// ---- Recorded chanting (Sanskrit only) ----
// The Sanskrit source streams a real chanting recording; if it cannot, the apps fall back to text-to-speech.

/** URL of the chanting recording for a verse, or null when the reference is not a real verse. */
export function recitationUrl(chapter: number, verse: number, baseUrl: string = RECITATION_BASE_URL): string | null {
  return audioUrlFor(chapter, verse, { baseUrl, padded: false });
}

/** Playback speed for recordings. Players keep the pitch, so slow stays natural. */
export const RECITATION_RATE: Record<SpeechSpeed, number> = { slow: 0.75, normal: 1 };

/** Give up on a recording that has not started playing after this long, then fall back to text-to-speech. */
export const RECITATION_TIMEOUT_MS = 8000;

export type RecitationState = { status: 'idle' } | { status: 'loading' } | { status: 'playing' } | { status: 'error'; message: string };

/** 'cancelled' means the user stopped or changed it, so no fallback should start. */
export type RecitationResult = 'started' | 'failed' | 'cancelled';

export type RecitationFallback = 'offline' | 'unavailable';

export const RECITATION_FALLBACK_NOTE: Record<RecitationFallback, string> = {
  offline: 'You are offline, so the verse is read with your device’s voice instead of the chanting recording.',
  unavailable: 'The chanting recording could not be loaded, so the verse is read with your device’s voice.',
};
/** Shown with a Retry button when the chanting recording cannot be played and nothing else is reading the verse. */
export const RECITATION_FAILED_MESSAGE: Record<RecitationFallback, string> = {
  offline: 'You are offline and this recording is not saved on this device. Connect to the internet and try again, or save the chapter’s audio from the Offline page.',
  unavailable: 'The chanting recording could not be loaded. Check your connection and try again.',
};
/** Shown up front when the device is offline and this verse's recording is not saved. */
export const RECITATION_NOT_SAVED_NOTE = 'You are offline and this recording is not saved on this device, so it may not play.';
export const SPEECH_SPEED_LABEL: Record<SpeechSpeed, string> = { slow: 'Slow', normal: 'Normal' };

/** Preferred BCP-47 locales per source, best first. Few devices ship a Sanskrit voice, so it falls back to Hindi. */
export const SPEECH_LOCALES: Record<SpeechSource, readonly string[]> = {
  sa: ['sa-IN', 'hi-IN'],
  hi: ['hi-IN'],
  gu: ['gu-IN'],
  en: ['en-IN', 'en-GB', 'en-US'],
};

/** Verse numbers like "॥2.47॥" or "।।2.47।।" at the end of a shloka are references, not words. */
const DIGIT = '[0-9\\u0966-\\u096F\\u0AE6-\\u0AEF]'; // ASCII, Devanagari and Gujarati digits
const TRAILING_MARKER = new RegExp(`[।॥|]{1,2}\\s*${DIGIT}+\\s*[.\\-:]\\s*${DIGIT}+\\s*[।॥|]{1,2}\\s*$`, 'u');

/** Make scripture text comfortable for a speech engine (no markers, one line, pauses kept). */
export function normalizeForSpeech(text: string): string {
  return cleanSourceText(text)
    .replace(TRAILING_MARKER, '')
    .replace(/॥|।।/gu, '।')
    .replace(/\s*\n+\s*/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim();
}

/** The text to read for a verse, or '' when that source is not available. */
export function speechText(verse: Verse, source: SpeechSource, gujarati: string | null): string {
  let raw = '';
  if (source === 'sa') raw = verse.slok;
  else if (source === 'gu') raw = gujarati ?? '';
  else raw = primaryTranslation(verse, source)?.text ?? '';
  return normalizeForSpeech(raw);
}

/** Which sources have something to read for this verse. Sanskrit is always offered. */
export function availableSpeechSources(verse: Verse, gujaratiReady: boolean): SpeechSource[] {
  return SPEECH_SOURCES.filter((s) => (s === 'gu' ? gujaratiReady : s === 'sa' ? Boolean(verse.slok) : speechText(verse, s, null) !== ''));
}

function canonical(code: string): string {
  return code.replace(/_/gu, '-').trim();
}

function languageOf(code: string): string {
  return canonical(code).split('-')[0].toLowerCase();
}

export interface ResolvedLocale {
  /** Locale to hand to the speech engine, in BCP-47 form (hi-IN). */
  locale: string;
  /** False when a fallback was used (for example a Hindi voice reading Sanskrit). */
  exact: boolean;
}

/**
 * Choose the best voice locale from what the device offers.
 * Returns null when the device has no suitable voice at all. An empty list means the
 * device could not report its voices, so we trust the first preferred locale.
 */
export function resolveSpeechLocale(source: SpeechSource, available: readonly string[]): ResolvedLocale | null {
  const preferred = SPEECH_LOCALES[source];
  if (available.length === 0) return { locale: preferred[0], exact: true };
  const have = available.map(canonical);
  const haveLower = have.map((c) => c.toLowerCase());
  for (let i = 0; i < preferred.length; i++) {
    const idx = haveLower.indexOf(preferred[i].toLowerCase());
    if (idx !== -1) return { locale: have[idx], exact: i === 0 };
  }
  // Same language, different region (en-AU when we asked for en-IN).
  for (let i = 0; i < preferred.length; i++) {
    const lang = languageOf(preferred[i]);
    const idx = have.findIndex((c) => languageOf(c) === lang);
    if (idx !== -1) return { locale: have[idx], exact: i === 0 };
  }
  return null;
}

/**
 * Split text into sentence-sized pieces. Several engines (notably Chrome) silently stop
 * long utterances, and short pieces also make "Stop" respond immediately.
 */
export function splitForSpeech(text: string, maxLength = 220): string[] {
  const clean = text.replace(/\s+/gu, ' ').trim();
  if (!clean) return [];
  const sentences = clean.match(/[^।॥.!?;]+[।॥.!?;]*\s*/gu) ?? [clean];
  const out: string[] = [];
  let current = '';
  const flush = () => {
    if (current.trim()) out.push(current.trim());
    current = '';
  };
  for (const sentence of sentences) {
    if (sentence.length > maxLength) {
      flush();
      // A very long sentence: break at word boundaries.
      let piece = '';
      for (const word of sentence.split(' ')) {
        if (piece && piece.length + word.length + 1 > maxLength) {
          out.push(piece.trim());
          piece = '';
        }
        piece += `${piece ? ' ' : ''}${word}`;
      }
      if (piece.trim()) out.push(piece.trim());
      continue;
    }
    if (current && current.length + sentence.length > maxLength) flush();
    current += sentence;
  }
  flush();
  return out;
}

export const SPEECH_FALLBACK_NOTE: Record<SpeechSource, string> = {
  sa: 'Sanskrit is read with a Hindi voice when your device has no Sanskrit voice.',
  hi: '',
  gu: 'Gujarati is read from the machine translation.',
  en: '',
};

export function noVoiceMessage(source: SpeechSource): string {
  return `No ${SPEECH_SOURCE_LABEL[source]} voice is installed on this device. Add one in your device’s text-to-speech settings, or pick another language.`;
}
