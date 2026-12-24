import { CARD_TEMPLATES } from '@shared/share.ts';
import type { CardTemplate } from '@shared/share.ts';
import { PREMIUM_UNLOCKED } from '../lib/features.ts';

/**
 * Colours and frames for the share card on the phone. Every style has a `premium` flag so some can become a
 * paid extra later: while PREMIUM_UNLOCKED is true (lib/features.ts) all of them are free to use.
 */
export interface CardStyle extends Omit<CardTemplate, 'id'> {
  id: string;
  premium: boolean;
}

const fromShared = (id: keyof typeof CARD_TEMPLATES): CardStyle => ({ ...CARD_TEMPLATES[id], premium: false });

const extra = (s: Omit<CardStyle, 'panel' | 'serif'>): CardStyle => ({ panel: 'rgba(0,0,0,0)', serif: false, ...s });

export const CARD_STYLES: CardStyle[] = [
  fromShared('teal'),
  fromShared('cream'),
  fromShared('night'),
  fromShared('gold'),
  extra({ id: 'saffron', label: 'Saffron', premium: false, background: '#F6A03C', backgroundEnd: '#EA7F1E', border: '#2E1500', slokColor: '#2E1500', textColor: '#2E1500', mutedColor: '#5A3510', accent: '#2E1500' }),
  extra({ id: 'lotus', label: 'Lotus', premium: false, background: '#FBE3EA', backgroundEnd: '#F5C9D6', border: '#8E2E52', slokColor: '#7A1F44', textColor: '#3B1A28', mutedColor: '#7C5565', accent: '#8E2E52' }),
  extra({ id: 'forest', label: 'Forest', premium: false, background: '#1F4D36', backgroundEnd: '#12301F', border: '#E9D79A', slokColor: '#F4F0DA', textColor: '#E8EEDC', mutedColor: '#B7C9B5', accent: '#E9D79A' }),
  extra({ id: 'mist', label: 'Mist', premium: false, background: '#EAF3F4', backgroundEnd: '#D3E6E8', border: '#0B5C62', slokColor: '#0B5C62', textColor: '#17323A', mutedColor: '#4C6A70', accent: '#0B5C62' }),
  extra({ id: 'maroon', label: 'Maroon', premium: true, background: '#5B1424', backgroundEnd: '#3E0C18', border: '#F2BC52', slokColor: '#FFF1D6', textColor: '#F6E6CF', mutedColor: '#D8B8A6', accent: '#F2BC52' }),
  extra({ id: 'indigo', label: 'Indigo', premium: true, background: '#26306B', backgroundEnd: '#171C45', border: '#C9D2FF', slokColor: '#F1F3FF', textColor: '#E3E7FF', mutedColor: '#AEB6E6', accent: '#F0C860' }),
  extra({ id: 'ink', label: 'Ink', premium: true, background: '#0B0B0D', backgroundEnd: '#000000', border: '#E8C36A', slokColor: '#FFFFFF', textColor: '#EDEDED', mutedColor: '#9A9A9A', accent: '#E8C36A' }),
];

export const cardStyle = (id: string): CardStyle => CARD_STYLES.find((s) => s.id === id) ?? CARD_STYLES[0];

export type CardFrameId = 'line' | 'double' | 'dashed' | 'corners' | 'none';

export interface CardFrame {
  id: CardFrameId;
  label: string;
  premium: boolean;
}

export const CARD_FRAMES: CardFrame[] = [
  { id: 'line', label: 'Line', premium: false },
  { id: 'dashed', label: 'Dashed', premium: false },
  { id: 'none', label: 'None', premium: false },
  { id: 'double', label: 'Double', premium: true },
  { id: 'corners', label: 'Corners', premium: true },
];

/** True when this style needs the paid plan and the reader does not have it. Nothing is locked yet. */
export const isLocked = (item: { premium: boolean }): boolean => item.premium && !PREMIUM_UNLOCKED;
