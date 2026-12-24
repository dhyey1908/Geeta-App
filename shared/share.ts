// Shloka share cards: templates, canvas formats, text composition and a text-fit
// estimator shared by the React Native card and the web canvas renderer.

import type { TranslationLanguage, Verse } from './types.ts';
import { APP_NAME } from './constants.ts';
import { primaryTranslation } from './verseContent.ts';
import { truncate } from './text.ts';
import { MACHINE_TRANSLATION_LABEL } from './gujarati.ts';

export type CardFormat = 'portrait' | 'square';
export type CardTemplateId = 'saffron' | 'traditional' | 'dark' | 'sepia' | 'minimal';

export const CARD_SIZES: Record<CardFormat, { width: number; height: number }> = {
  portrait: { width: 1080, height: 1920 },
  square: { width: 1080, height: 1080 },
};

export interface CardTemplate {
  id: CardTemplateId;
  label: string;
  background: string;
  /** Optional second colour for a vertical gradient. */
  backgroundEnd?: string;
  panel: string;
  border: string;
  slokColor: string;
  textColor: string;
  mutedColor: string;
  accent: string;
  /** Serif looks more traditional; sans is cleaner. */
  serif: boolean;
}

export const CARD_TEMPLATES: Record<CardTemplateId, CardTemplate> = {
  saffron: {
    id: 'saffron',
    label: 'Saffron',
    background: '#F59E3B',
    backgroundEnd: '#E0701A',
    panel: 'rgba(255,248,236,0.96)',
    border: '#7A3B05',
    slokColor: '#6B2E04',
    textColor: '#2B2118',
    mutedColor: '#6B4A2B',
    accent: '#8A3F06',
    serif: true,
  },
  traditional: {
    id: 'traditional',
    label: 'Traditional',
    background: '#7B1E1E',
    backgroundEnd: '#4E1010',
    panel: 'rgba(253,244,222,0.97)',
    border: '#D4A017',
    slokColor: '#5A1212',
    textColor: '#2B2118',
    mutedColor: '#6B4A2B',
    accent: '#8A5A00',
    serif: true,
  },
  dark: {
    id: 'dark',
    label: 'Dark',
    background: '#15110D',
    backgroundEnd: '#241A12',
    panel: 'rgba(42,34,26,0.96)',
    border: '#F4A261',
    slokColor: '#F4A261',
    textColor: '#F3EADD',
    mutedColor: '#C9BBAA',
    accent: '#F4A261',
    serif: true,
  },
  sepia: {
    id: 'sepia',
    label: 'Sepia',
    background: '#E9DCBC',
    backgroundEnd: '#D8C79B',
    panel: 'rgba(251,245,230,0.97)',
    border: '#9A4A0A',
    slokColor: '#6E3206',
    textColor: '#3B2F1E',
    mutedColor: '#5E4E33',
    accent: '#7A3A05',
    serif: true,
  },
  minimal: {
    id: 'minimal',
    label: 'Minimal',
    background: '#FFFFFF',
    panel: 'rgba(255,255,255,0)',
    border: '#E5E5E5',
    slokColor: '#111111',
    textColor: '#222222',
    mutedColor: '#555555',
    accent: '#B45309',
    serif: false,
  },
};

export const CARD_TEMPLATE_IDS = Object.keys(CARD_TEMPLATES) as CardTemplateId[];

export interface CardContent {
  chapter: number;
  verse: number;
  slok: string;
  translation: string;
  translationLabel: string;
  language: TranslationLanguage;
  /** Extra attribution line (e.g. machine translation notice). */
  note: string | null;
  brand: string;
  reference: string;
}

/** Choose and label the translation to print on a card. Returns null body text when unavailable. */
export function composeCardContent(
  verse: Verse,
  language: TranslationLanguage,
  gujarati: string | null,
): CardContent {
  let translation = '';
  let label = '';
  let note: string | null = null;
  if (language === 'gu') {
    translation = gujarati ?? '';
    label = 'Gujarati';
    note = 'Machine-translated from Hindi';
  } else {
    const entry = primaryTranslation(verse, language);
    translation = entry?.text ?? '';
    label = entry ? (language === 'hi' ? 'Hindi' : 'English') : '';
  }
  return {
    chapter: verse.chapter,
    verse: verse.verse,
    slok: verse.slok,
    translation,
    translationLabel: label,
    language,
    note,
    brand: APP_NAME,
    reference: `Bhagavad Gita ${verse.chapter}.${verse.verse}`,
  };
}

/** Plain-text fallback used for "Share as text" and when image sharing is unavailable. */
export function buildShareText(content: CardContent): string {
  const lines = [content.slok.trim(), ''];
  if (content.translation) {
    lines.push(content.translation.trim());
    const attribution = [content.translationLabel, content.note].filter(Boolean).join(' · ');
    if (attribution) lines.push(`(${attribution})`);
    lines.push('');
  }
  lines.push(`— ${content.reference}`, `Shared from ${content.brand}`);
  return lines.join('\n');
}

export function shareFileName(content: Pick<CardContent, 'chapter' | 'verse'>, format: CardFormat): string {
  return `gita-saarthi-${content.chapter}-${content.verse}-${format}.png`;
}

/** Longest translation printed on a card; beyond this we shorten with an ellipsis. */
export const MAX_CARD_TRANSLATION_CHARS: Record<CardFormat, number> = { portrait: 520, square: 300 };

export function limitCardTranslation(text: string, format: CardFormat): string {
  return truncate(text.trim(), MAX_CARD_TRANSLATION_CHARS[format]);
}

export interface FitOptions {
  text: string;
  boxWidth: number;
  boxHeight: number;
  maxSize: number;
  minSize: number;
  /** Average glyph advance as a fraction of font size (Devanagari/Gujarati ≈ 0.6). */
  charWidth?: number;
  lineHeight?: number;
}

/**
 * Estimate the largest font size at which `text` (honouring explicit newlines)
 * fits inside a box. Used where text cannot be measured (React Native).
 */
export function fitFontSize(options: FitOptions): number {
  const { text, boxWidth, boxHeight, maxSize, minSize } = options;
  const charWidth = options.charWidth ?? 0.6;
  const lineHeight = options.lineHeight ?? 1.45;
  const paragraphs = text.split('\n');
  for (let size = maxSize; size > minSize; size -= 1) {
    const perLine = Math.max(1, Math.floor(boxWidth / (size * charWidth)));
    let lines = 0;
    for (const p of paragraphs) lines += Math.max(1, Math.ceil(p.length / perLine));
    if (lines * size * lineHeight <= boxHeight) return size;
  }
  return minSize;
}

export { MACHINE_TRANSLATION_LABEL };
