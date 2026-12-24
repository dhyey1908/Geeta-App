// Recordings saved offline before the app switched to its own audio library are the older gita/gita voice.
// They would keep playing ahead of the new recordings, so they are cleared once, when the library changes.

import type { AudioStore } from './audioCache.ts';
import type { KeyValueStore } from './storage.ts';

/** Bump this whenever the hosted recordings change, so devices drop copies of the previous ones. */
export const AUDIO_LIBRARY_ID = 'jdhruv14-gita-press-v1';
export const AUDIO_LIBRARY_KEY = 'bg_audio_library';

/** Clears saved audio if it came from a different library. Returns true when something was cleared. */
export async function purgeStaleAudio(kv: KeyValueStore, store: AudioStore): Promise<boolean> {
  if ((await kv.getItem(AUDIO_LIBRARY_KEY)) === AUDIO_LIBRARY_ID) return false;
  await store.clear();
  await kv.setItem(AUDIO_LIBRARY_KEY, AUDIO_LIBRARY_ID);
  return true;
}
