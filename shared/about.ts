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

const BASE_ATTRIBUTION_LINES: readonly string[] = [
  'Sanskrit text and transliteration: Bhagavad Gita API.',
  'Hindi translation and commentary: Swami Ramsukhdas, as published by Gita Press, Gorakhpur (Sadhak Sanjivani).',
  'English translation: Swami Sivananda. Where he wrote nothing on a verse, the English of Shri Purohit Swami, Swami Gambirananda, Swami Adidevananda or A.C. Bhaktivedanta Swami Prabhupada is shown (first one available). Where Swami Ramsukhdas wrote nothing in Hindi, the Hindi of Swami Tejomayananda is shown, or the next verse’s text when the two verses are explained together.',
  'Life-wisdom verse selections and short reflections: curated for this app (editorial, not scripture).',
];

/** Credit for the chanting recordings served by the public default host. */
export const AUDIO_CREDIT_PUBLIC =
  'Sanskrit chanting recordings: the open-source gita/gita project (github.com/gita/gita, Unlicense), streamed on demand.';

/** Credit for the app's own audio library, built from the Bhagavad-Gita_Audio dataset. */
export const AUDIO_CREDIT_LIBRARY =
  'Sanskrit chanting recordings: the “Bhagavad-Gita_Audio” dataset by Dhruv Jaradi (huggingface.co/datasets/JDhruv14/Bhagavad-Gita_Audio), published under the Apache License 2.0 and converted to MP3 for streaming. See the dataset page for details of the recordings.';

/** The credits list; the audio line depends on which audio host the app is configured to use. */
export function attributionLines(libraryAudio: boolean): readonly string[] {
  const lines = [...BASE_ATTRIBUTION_LINES];
  lines.splice(3, 0, libraryAudio ? AUDIO_CREDIT_LIBRARY : AUDIO_CREDIT_PUBLIC);
  return lines;
}

export const ATTRIBUTION_LINES: readonly string[] = attributionLines(true);

export const OFFLINE_LICENSE_NOTE =
  'Offline copies are saved only in this device’s own storage for your personal reading. They are never bundled into the app or shared with anyone.';
