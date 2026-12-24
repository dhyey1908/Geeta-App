/** Sanskrit (Devanagari) labels used as the app's primary UI language. Framework-free. */

const DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'] as const;

/** 47 → "४७". */
export function devanagariNumber(n: number): string {
  return String(Math.trunc(n))
    .split('')
    .map((c) => (c >= '0' && c <= '9' ? DIGITS[Number(c)] : c))
    .join('');
}

export const adhyayaLabel = (chapter: number): string => `अध्याय ${devanagariNumber(chapter)}`;
export const shlokaLabel = (verse: number): string => `श्लोक ${devanagariNumber(verse)}`;
/** "अध्याय २ · श्लोक ४७" */
export const verseRefLabel = (chapter: number, verse: number): string => `${adhyayaLabel(chapter)} · ${shlokaLabel(verse)}`;
/** Compact chapter pill: "अ. २". */
export const adhyayaShort = (chapter: number): string => `अ. ${devanagariNumber(chapter)}`;
/** "१८ श्लोकाः" */
export const shlokaCountLabel = (count: number): string => `${devanagariNumber(count)} श्लोकाः`;

export const SANSKRIT_LABELS = {
  appName: 'गीता सारथी',
  home: 'गृहम्',
  read: 'पठनम्',
  explore: 'अन्वेषणम्',
  saved: 'सङ्ग्रहः',
  settings: 'विन्यासः',
  dailyShloka: 'दैनिक श्लोक',
  allChapters: 'अष्टादश अध्यायाः',
  chapter: 'अध्याय',
  completed: 'सम्पूर्णम्',
} as const;
