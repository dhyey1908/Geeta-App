// Unicode-aware text helpers: normalization for multilingual search, match
// highlighting, UTF-8 length measurement and sentence-aware chunking.

const DEVANAGARI_DIGITS = '०१२३४५६७८९';
const GUJARATI_DIGITS = '૦૧૨૩૪૫૬૭૮૯';

/** Convert Devanagari / Gujarati digits to ASCII digits. */
export function toAsciiDigits(input: string): string {
  let out = '';
  for (const ch of input) {
    const d = DEVANAGARI_DIGITS.indexOf(ch);
    if (d >= 0) {
      out += String(d);
      continue;
    }
    const g = GUJARATI_DIGITS.indexOf(ch);
    out += g >= 0 ? String(g) : ch;
  }
  return out;
}

const LATIN_COMBINING = /[̀-ͯ]/g;
const IGNORABLE = /[​-‍⁠﻿]/;
const PUNCT = /[\p{P}\p{S}]/u;
const SPACE = /\s/;

/** Normalize a single code point to zero or more characters (never changes script). */
function normalizeChar(ch: string): string {
  if (IGNORABLE.test(ch)) return '';
  if (SPACE.test(ch)) return ' ';
  if (PUNCT.test(ch)) return ' ';
  // Chandrabindu and anusvara are used interchangeably in Sanskrit/Hindi typing.
  if (ch === 'ँ') return 'ं';
  return ch.normalize('NFD').replace(LATIN_COMBINING, '').toLowerCase();
}

export interface NormalizedText {
  /** Normalized string used for matching. */
  text: string;
  /** For every character index in `text`, the start offset in the original string. */
  starts: number[];
  /** For every character index in `text`, the end offset (exclusive) in the original string. */
  ends: number[];
}

/**
 * Normalize with offset tracking so matches can be mapped back to the original
 * text for highlighting. Strips Latin diacritics (ā -> a, ṣ -> s), lowercases,
 * removes zero-width joiners and punctuation, folds anusvara/chandrabindu and
 * keeps Devanagari/Gujarati letters and vowel signs intact.
 */
export function normalizeWithMap(input: string): NormalizedText {
  const text: string[] = [];
  const starts: number[] = [];
  const ends: number[] = [];
  let offset = 0;
  // Digits are mapped 1:1 per code point, so offsets stay aligned with `input`.
  for (const ch of input) {
    const out = normalizeChar(toAsciiDigits(ch));
    for (const o of out) {
      text.push(o);
      starts.push(offset);
      ends.push(offset + ch.length);
    }
    offset += ch.length;
  }
  return { text: text.join(''), starts, ends };
}

export function normalizeText(input: string): string {
  return normalizeWithMap(input).text.replace(/ +/g, ' ').trim();
}

export function tokenize(query: string): string[] {
  const norm = normalizeText(query);
  return norm ? norm.split(' ').filter(Boolean) : [];
}

export interface TextRange {
  start: number;
  end: number;
}

/** Ranges (in the original string) of every occurrence of every token. */
export function findMatchRanges(original: string, tokens: readonly string[]): TextRange[] {
  if (!original || tokens.length === 0) return [];
  const { text, starts, ends } = normalizeWithMap(original);
  const ranges: TextRange[] = [];
  for (const token of tokens) {
    if (!token) continue;
    let idx = text.indexOf(token);
    while (idx !== -1) {
      ranges.push({ start: starts[idx], end: ends[idx + token.length - 1] });
      idx = text.indexOf(token, idx + token.length);
    }
  }
  ranges.sort((a, b) => a.start - b.start || b.end - a.end);
  const merged: TextRange[] = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r.start <= last.end) last.end = Math.max(last.end, r.end);
    else merged.push({ ...r });
  }
  return merged;
}

export interface TextPart {
  text: string;
  match: boolean;
}

export function splitByMatches(original: string, tokens: readonly string[]): TextPart[] {
  const ranges = findMatchRanges(original, tokens);
  if (ranges.length === 0) return [{ text: original, match: false }];
  const parts: TextPart[] = [];
  let cursor = 0;
  for (const r of ranges) {
    if (r.start > cursor) parts.push({ text: original.slice(cursor, r.start), match: false });
    parts.push({ text: original.slice(r.start, r.end), match: true });
    cursor = r.end;
  }
  if (cursor < original.length) parts.push({ text: original.slice(cursor), match: false });
  return parts;
}

/** A window of `original` around the first match, with ellipses when trimmed. */
export function makeSnippet(original: string, tokens: readonly string[], radius = 70): string {
  const ranges = findMatchRanges(original, tokens);
  if (ranges.length === 0 || original.length <= radius * 2) {
    return original.replace(/\s+/g, ' ').trim();
  }
  const first = ranges[0];
  const start = Math.max(0, first.start - radius);
  const end = Math.min(original.length, first.end + radius);
  const slice = original.slice(start, end).replace(/\s+/g, ' ').trim();
  return `${start > 0 ? '… ' : ''}${slice}${end < original.length ? ' …' : ''}`;
}

/** Number of bytes `s` occupies in UTF-8 (MyMemory limits queries by bytes). */
export function utf8Length(s: string): number {
  let bytes = 0;
  for (const ch of s) {
    const cp = ch.codePointAt(0) as number;
    bytes += cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
  }
  return bytes;
}

/**
 * Split text into chunks of at most `maxBytes` UTF-8 bytes, preferring
 * sentence boundaries (danda, double danda, full stop, ? ! ;) then commas,
 * then spaces. Joining the chunks with a space reproduces the input.
 */
export function chunkByBytes(input: string, maxBytes: number): string[] {
  const text = input.trim();
  if (!text) return [];
  if (utf8Length(text) <= maxBytes) return [text];

  const chunks: string[] = [];
  let rest = text;
  while (rest.length > 0) {
    if (utf8Length(rest) <= maxBytes) {
      chunks.push(rest.trim());
      break;
    }
    // Largest prefix (in UTF-16 units, on code point boundaries) that fits.
    let bytes = 0;
    let end = 0;
    for (const ch of rest) {
      const b = utf8Length(ch);
      if (bytes + b > maxBytes) break;
      bytes += b;
      end += ch.length;
    }
    const window = rest.slice(0, end);
    let cut = lastBoundary(window, /[।॥.?!;]\s/g);
    if (cut < window.length * 0.3) cut = Math.max(cut, lastBoundary(window, /[,:–—-]\s/g));
    if (cut < window.length * 0.3) cut = Math.max(cut, window.lastIndexOf(' ') + 1);
    if (cut <= 0) cut = window.length;
    chunks.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trimStart();
  }
  return chunks.filter(Boolean);
}

function lastBoundary(window: string, re: RegExp): number {
  let cut = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(window)) !== null) cut = m.index + m[0].length;
  return cut;
}

/**
 * Remove the leading verse-number marker the API puts in front of most
 * translations and commentaries ("।।2.47।।", "2.47.", "2.47।।"). Only the
 * marker is removed; the scripture text itself is never modified.
 */
export function stripVerseMarker(text: string): string {
  let out = text.trim();
  // A marker may cover several verses: "।।1.4 -- 1.6।।" (the API repeats one combined translation for each).
  const range = '(?:\\s*(?:--|[–—-])\\s*\\d+(?:\\s*[.\\-:]\\s*\\d+)?)?';
  const patterns = [
    new RegExp(`^[।|॥]{1,2}\\s*\\d+\\s*[.\\-:]\\s*\\d+${range}\\s*[।|॥]{1,3}\\s*`, 'u'),
    new RegExp(`^\\d+\\s*[.\\-:]\\s*\\d+${range}\\s*(?:[।|॥]{1,2}|[.:])?\\s*`, 'u'),
  ];
  for (let i = 0; i < 2; i++) {
    for (const p of patterns) out = out.replace(p, '');
  }
  return out.trim();
}

const RANGE_MARKER = /^[।|॥]{1,2}\s*(\d+)\s*[.\-:]\s*(\d+)\s*(?:--|[–—-])\s*(?:(\d+)\s*[.\-:]\s*)?(\d+)\s*[।|॥]{1,2}/u;

/**
 * "1.4–1.6" when the text opens with a marker that covers several verses, otherwise null.
 * `toAppVerse` converts the source's verse numbers (chapter 13 counts one extra opening verse).
 */
export function parseVerseRange(raw: string, toAppVerse: (chapter: number, verse: number) => number | null = (_c, v) => v): string | null {
  const m = RANGE_MARKER.exec(raw.trim());
  if (!m) return null;
  const c1 = Number(m[1]);
  const c2 = m[3] ? Number(m[3]) : c1;
  const v1 = toAppVerse(c1, Number(m[2]));
  const v2 = toAppVerse(c2, Number(m[4]));
  if (v1 === null || v2 === null || (c1 === c2 && v1 >= v2)) return null;
  return `${c1}.${v1}–${c2}.${v2}`;
}

const FOOTNOTE = /\s*\(\s*टिप्पणी[^)]*\)/gu;
const DOUBLED_SIGN = /([\u093E-\u094D\u0962\u0963])\1+/gu;

/**
 * Translation and commentary text ready to show: the leading verse marker (also ranges) and the
 * source's footnote references "(टिप्पणी प0 1.2)" are removed, a vowel sign typed twice is collapsed,
 * and for English the hard line breaks of the printed edition are joined (blank lines stay).
 * Never used on the Sanskrit shloka itself.
 */
export function cleanSourceText(raw: string, opts: { joinLines?: boolean } = {}): string {
  // The source puts a label in front of a few texts (18.2) and has a stray "?" where a comma belongs.
  let out = stripVerseMarker(raw.replace(/^\s*Hindi (?:Translation|Commentary) By Swami Ramsukhdas\s*/iu, '').replace(/यज्ञ\? दान/gu, 'यज्ञ, दान'));
  if (FOOTNOTE.test(out)) {
    FOOTNOTE.lastIndex = 0;
    out = out.replace(FOOTNOTE, '').replace(/[ \t\u00a0]+([।,;])/gu, '$1');
  }
  FOOTNOTE.lastIndex = 0;
  out = out.replace(DOUBLED_SIGN, '$1').replace(/[ \t\u00a0]{2,}/gu, ' ');
  if (opts.joinLines) out = out.replace(/([^\n])\n(?!\n)/gu, '$1 ');
  return stripVerseMarker(out).trim();
}

const NBSP = '\u00a0';
const CLOSING_TOKEN = /^[|।॥0-9\u0966-\u096F.\-:]+$/u;

/**
 * Keep each line's closing danda and verse number glued to the last word (no-break spaces),
 * so a narrow screen or large text never leaves "||१-१||" alone on a line.
 */
export function bindClosing(text: string): string {
  return text
    .split('\n')
    .map((line) => {
      const tokens = line.trim().split(/\s+/u);
      let i = tokens.length;
      while (i > 1 && CLOSING_TOKEN.test(tokens[i - 1])) i--;
      if (i === tokens.length || i < 1) return line;
      // The hyphen inside "||1-1||" must not be a place to break either.
      // A line may also break right after a bar or danda, so those get a word joiner behind them.
      const tail = tokens
        .slice(i - 1)
        .join(NBSP)
        .replace(/-/gu, '\u2011')
        .replace(/([|।॥])(?=[^\s\u2060])/gu, '$1\u2060');
      return [...tokens.slice(0, i - 1), tail].join(' ');
    })
    .join('\n');
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

const SOURCE_MARKER_AT_END = /\s*[|।॥]{1,2}\s*[0-9\u0966-\u096F]+(?:\s*[.\-\u2013:]\s*[0-9\u0966-\u096F]+)*\s*[|।॥]{1,2}\s*$/u;
/** The source's closing "||2-47||" reference removed from the end of a shloka or its transliteration. */
export function stripClosingMarker(text: string): string {
  return text.replace(SOURCE_MARKER_AT_END, '').trim();
}

const DANDA_ONLY = /^[।॥]+$/u;
/** A half-verse longer than this (in letters) is shown as two lines of a four-line shloka. */
const LINE_SPLIT_AT = 22;

function splitAtMiddleWord(words: string[]): [string[], string[]] {
  if (words.length < 2) return [words, []];
  let best = 1;
  let bestGap = Infinity;
  let left = 0;
  const total = words.reduce((n, w) => n + [...w].length, 0) + (words.length - 1);
  for (let i = 1; i < words.length; i++) {
    left += [...words[i - 1]].length + (i > 1 ? 1 : 0);
    const gap = Math.abs(left - (total - left - 1));
    if (gap < bestGap) {
      bestGap = gap;
      best = i;
    }
  }
  return [words.slice(0, best), words.slice(best)];
}

/**
 * The shloka as display lines: the source's "|" and "||N-N||" become ।  and ॥N॥ (when a verse number
 * is given), each half-verse longer than ~22 letters is split at the word nearest its middle so the
 * shloka reads as four short lines, and every closing mark is glued to its last word (see bindClosing)
 * so no line ever starts with ।, ॥ or the verse number. The Sanskrit words themselves are never changed.
 */
export function shlokaLines(slok: string, verseNumber?: string): string[] {
  const body = slok.replace(/\r/gu, '').trim().replace(SOURCE_MARKER_AT_END, '');
  const sourceLines = body
    .split(/\n+/u)
    .map((l) => l.replace(/\|\|/gu, '॥').replace(/\|/gu, '।').trim())
    .filter(Boolean);
  const out: string[] = [];
  sourceLines.forEach((line, index) => {
    const last = index === sourceLines.length - 1;
    const tokens = line.split(/\s+/u).filter(Boolean);
    let closing = '';
    while (tokens.length > 1 && DANDA_ONLY.test(tokens[tokens.length - 1])) closing = tokens.pop() + closing;
    // A danda written against the last word ("उवाच।") is separated so the line can be measured and re-closed.
    const lastToken = tokens[tokens.length - 1];
    const attached = /^(.*?)([।॥]+)$/u.exec(lastToken);
    if (attached && attached[1]) {
      tokens[tokens.length - 1] = attached[1];
      closing = attached[2] + closing;
    }
    if (last) closing = verseNumber ? `॥${verseNumber}॥` : '॥';
    const letters = tokens.reduce((n, w) => n + [...w].length, 0) + tokens.length - 1;
    const parts = letters > LINE_SPLIT_AT && tokens.length > 1 ? splitAtMiddleWord(tokens) : [tokens, []];
    const pieces = parts.filter((p) => p.length > 0).map((p) => p.join(' '));
    if (closing) pieces[pieces.length - 1] += ` ${closing}`;
    out.push(...pieces);
  });
  return bindClosing(out.join('\n')).split('\n');
}
