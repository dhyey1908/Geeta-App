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
  const patterns = [
    /^[।|॥]{1,2}\s*\d+\s*[.\-:]\s*\d+\s*[।|॥]{1,2}\s*/u,
    /^\d+\s*[.\-:]\s*\d+\s*(?:[।|॥]{1,2}|[.:])?\s*/u,
  ];
  for (let i = 0; i < 2; i++) {
    for (const p of patterns) out = out.replace(p, '');
  }
  return out.trim();
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}
