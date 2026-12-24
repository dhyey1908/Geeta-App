import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import NetInfo from '@react-native-community/netinfo';
import type { PersistedStore } from '@shared/storage.ts';
import { toggleBookmark, addBookmark, removeBookmark, isBookmarked as isBookmarkedFn } from '@shared/bookmarks.ts';
import { addNote, deleteNote, updateNote } from '@shared/notes.ts';
import { markRead, setLastRead, unmarkRead, isRead as isReadFn } from '@shared/progress.ts';
import { patchSettings } from '@shared/settings.ts';
import type { AppSettings, Note } from '@shared/types.ts';
import { GUJARATI_MEANING } from '../lib/features.ts';
import { bookmarksStore, downloads, notesStore, progressStore, searchIndex, settingsStore } from '../services/index.ts';

export function useStore<T>(store: PersistedStore<T>): T {
  return useSyncExternalStore(store.subscribe, store.get);
}

export function useSettings() {
  const stored = useStore(settingsStore);
  // Gujarati meaning and the transliteration switch are not offered for now: whatever was saved earlier is
  // kept on disk but ignored, so the screens never show them.
  const settings = useMemo<AppSettings>(
    () => ({
      ...stored,
      preferredLanguage: !GUJARATI_MEANING && stored.preferredLanguage === 'gu' ? 'hi' : stored.preferredLanguage,
      visibleTranslations: { ...stored.visibleTranslations, gu: GUJARATI_MEANING ? stored.visibleTranslations.gu : false },
      showTransliteration: true,
    }),
    [stored],
  );
  const update = useCallback((patch: Partial<AppSettings>) => settingsStore.set((s) => patchSettings(s, patch)), []);
  const reset = useCallback(() => settingsStore.reset(), []);
  return { settings, update, reset };
}

export function useBookmarks() {
  const state = useStore(bookmarksStore);
  return {
    items: state.items,
    isBookmarked: (chapter: number, verse: number) => isBookmarkedFn(state, chapter, verse),
    toggle: (ref: { chapter: number; verse: number; slok?: string }) => bookmarksStore.set((s) => toggleBookmark(s, ref)),
    add: (ref: { chapter: number; verse: number; slok?: string }) => bookmarksStore.set((s) => addBookmark(s, ref)),
    remove: (chapter: number, verse: number) => bookmarksStore.set((s) => removeBookmark(s, chapter, verse)),
  };
}

export function useNotes() {
  const state = useStore(notesStore);
  return {
    items: state.items as readonly Note[],
    add: (chapter: number, verse: number, text: string) => notesStore.set((s) => addNote(s, { chapter, verse, text })),
    update: (id: string, text: string) => notesStore.set((s) => updateNote(s, id, text)),
    remove: (id: string) => notesStore.set((s) => deleteNote(s, id)),
  };
}

export function useProgress() {
  const state = useStore(progressStore);
  return {
    state,
    isRead: (chapter: number, verse: number) => isReadFn(state, chapter, verse),
    markRead: (chapter: number, verse: number) => progressStore.set((s) => markRead(s, chapter, verse)),
    unmarkRead: (chapter: number, verse: number) => progressStore.set((s) => unmarkRead(s, chapter, verse)),
    setLast: (chapter: number, verse: number) => progressStore.set((s) => setLastRead(s, chapter, verse)),
    reset: () => progressStore.reset(),
  };
}

export function useDownloads() {
  const state = useSyncExternalStore(downloads.subscribe, downloads.getState);
  useEffect(() => {
    void downloads.refresh();
  }, []);
  return { state, manager: downloads };
}

/** Re-render whenever the local search index changes. */
export function useSearchIndexVersion(): number {
  return useSyncExternalStore(searchIndex.subscribe, searchIndex.version);
}

export function useDebounced<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}

/** True unless the device reports no internet connection. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    return NetInfo.addEventListener((s) => setOnline(s.isConnected !== false && s.isInternetReachable !== false));
  }, []);
  return online;
}
