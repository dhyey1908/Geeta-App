// Attribution and licensing text shown in Settings → About (identical on every platform).

export const DATA_SOURCE = {
  name: 'Bhagavad Gita API (vedicscriptures.github.io)',
  url: 'https://vedicscriptures.github.io',
  license: 'The API source code is MIT licensed. The scripture texts, translations and commentaries are the work of the authors credited below.',
} as const;

export const TRANSLATION_SERVICE = {
  name: 'MyMemory Translation (api.mymemory.translated.net)',
  url: 'https://mymemory.translated.net',
  note: 'Gujarati text is machine-translated from the Hindi translation through MyMemory’s free service. It is not a scholarly translation and may be inaccurate.',
} as const;

export const ATTRIBUTION_LINES: readonly string[] = [
  'Sanskrit text and transliteration: Bhagavad Gita API.',
  'Hindi translation and commentary: Swami Ramsukhdas, as published by Gita Press, Gorakhpur (Sadhak Sanjivani).',
  'English translation: Swami Sivananda.',
  'Sanskrit chanting recordings: the open-source gita/gita project (github.com/gita/gita, Unlicense), streamed on demand and never stored in the app.',
  'Life-wisdom verse selections and short reflections: curated for this app (editorial, not scripture).',
];

export const OFFLINE_LICENSE_NOTE =
  'Offline copies are saved only in this device’s own storage for your personal reading. They are never bundled into the app or shared with anyone.';
