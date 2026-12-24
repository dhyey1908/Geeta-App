// Verse numbering. The app uses the Gita Press (Gorakhpur) numbering: 18 chapters, 700 shlokas.
//
// Most online sources (the Bhagavad Gita API, the gita/gita recordings, the Bhagavad-Gita_Audio dataset)
// count Arjuna's opening question of chapter 13, "प्रकृतिं पुरुषं चैव…", as verse 13.1 and so give that
// chapter 35 verses. Gita Press does not number that line, and its 13.1 is "इदं शरीरं कौन्तेय…".
// Everything the user sees is in Gita Press numbering; these helpers translate only where the app
// talks to such a source, so no screen, bookmark or audio file is ever off by one.

/** Chapter → how many source verses come before app verse 1 (that many leading source verses are not Gita Press verses). */
export const SOURCE_VERSE_OFFSET: Readonly<Record<number, number>> = { 13: 1 };

/** The source's verse number for an app (Gita Press) verse. */
export function toSourceVerse(chapter: number, verse: number): number {
  return verse + (SOURCE_VERSE_OFFSET[chapter] ?? 0);
}

/** The app verse for a source verse, or null for source verses that Gita Press does not number (13.1 in source numbering). */
export function fromSourceVerse(chapter: number, sourceVerse: number): number | null {
  const verse = sourceVerse - (SOURCE_VERSE_OFFSET[chapter] ?? 0);
  return verse >= 1 ? verse : null;
}

/** How many verses a source has in a chapter that the app counts as `appCount`. */
export function sourceVerseCount(chapter: number, appCount: number): number {
  return appCount + (SOURCE_VERSE_OFFSET[chapter] ?? 0);
}

/**
 * Where a verse saved by an earlier version of the app (source numbering) now lives.
 * The omitted opening question maps to verse 1, so a bookmark or note on it is kept, not lost.
 */
export function migrateOldVerse(chapter: number, verse: number): number {
  const off = SOURCE_VERSE_OFFSET[chapter] ?? 0;
  return off ? Math.max(1, verse - off) : verse;
}

const DEVANAGARI = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];
const toDevanagari = (n: number) => String(n).replace(/\d/gu, (d) => DEVANAGARI[Number(d)]);
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');

/**
 * The Sanskrit and transliteration end with the source's own verse marker, "||१३-३||" / "||13-3||".
 * Rewrite it to the app's number so what is printed matches the verse number shown on the screen.
 */
export function renumberVerseMarker(text: string, chapter: number, fromVerse: number, toVerse: number): string {
  if (fromVerse === toVerse) return text;
  const forms: Array<[string, string]> = [
    [`${chapter}`, `${fromVerse}`],
    [toDevanagari(chapter), toDevanagari(fromVerse)],
  ];
  let out = text;
  for (const [c, v] of forms) {
    const target = c === `${chapter}` ? `${toVerse}` : toDevanagari(toVerse);
    const re = new RegExp(`(?<![\\d०-९])${escapeRe(c)}([-.])${escapeRe(v)}(?![\\d०-९])`, 'gu');
    out = out.replace(re, `${c}$1${target}`);
  }
  return out;
}
