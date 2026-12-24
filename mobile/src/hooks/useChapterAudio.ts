import { useCallback, useEffect, useRef, useState } from 'react';
import { CHAPTER_VERSE_COUNTS, verseCount } from '@shared/constants.ts';
import { downloadChapterAudio } from '@shared/audioCache.ts';
import { AUDIO_SOURCE, audioStore } from '../lib/audioLibrary.ts';

export interface ChapterAudioState {
  saved: number;
  total: number;
  running: boolean;
  done: number;
  failed: number;
  error: string | null;
}

/** Offline copies of one chapter's recordings: how many are saved, download all, remove all. */
export function useChapterAudio(chapter: number, onChanged?: () => void) {
  const total = verseCount(chapter);
  const [state, setState] = useState<ChapterAudioState>({ saved: 0, total, running: false, done: 0, failed: 0, error: null });
  const abort = useRef({ aborted: false });

  const refresh = useCallback(async () => {
    const saved = (await audioStore.savedVerses(chapter)).length;
    setState((s) => ({ ...s, saved, total: verseCount(chapter) }));
  }, [chapter]);

  useEffect(() => {
    void refresh();
    const signal = abort.current;
    return () => {
      signal.aborted = true;
    };
  }, [refresh]);

  const download = useCallback(async () => {
    const signal = { aborted: false };
    abort.current = signal;
    setState((s) => ({ ...s, running: true, done: 0, failed: 0, error: null }));
    try {
      const result = await downloadChapterAudio(chapter, audioStore, AUDIO_SOURCE, {
        signal,
        onProgress: (p) => setState((s) => ({ ...s, done: p.done })),
      });
      setState((s) => ({
        ...s,
        running: false,
        failed: result.failed.length,
        error: result.failed.length ? `${result.failed.length} recording${result.failed.length === 1 ? '' : 's'} could not be saved. Check your connection and try again.` : null,
      }));
    } catch (e) {
      setState((s) => ({ ...s, running: false, error: e instanceof Error ? e.message : 'The download failed.' }));
    }
    await refresh();
    onChanged?.();
  }, [chapter, refresh, onChanged]);

  const cancel = useCallback(() => {
    abort.current.aborted = true;
  }, []);

  const remove = useCallback(async () => {
    await audioStore.removeChapter(chapter);
    await refresh();
    onChanged?.();
  }, [chapter, refresh, onChanged]);

  return { ...state, download, cancel, remove };
}

export interface AllAudioState {
  /** Recordings saved on this device, per chapter (index 0 = chapter 1). */
  saved: number[];
  /** The chapter being saved right now. */
  active: { chapter: number; done: number; total: number } | null;
  error: string | null;
}

/** Offline chanting for every chapter at once: counts, "save all", save or remove one chapter, remove everything. */
export function useAllChapterAudio() {
  const [state, setState] = useState<AllAudioState>({ saved: CHAPTER_VERSE_COUNTS.map(() => 0), active: null, error: null });
  const abort = useRef({ aborted: false });

  const refresh = useCallback(async () => {
    const saved = await Promise.all(CHAPTER_VERSE_COUNTS.map((_, i) => audioStore.savedVerses(i + 1).then((v) => v.length)));
    setState((s) => ({ ...s, saved }));
  }, []);

  useEffect(() => {
    void refresh();
    const signal = abort.current;
    return () => {
      signal.aborted = true;
    };
  }, [refresh]);

  const run = useCallback(
    async (chapters: number[]) => {
      const signal = { aborted: false };
      abort.current = signal;
      let failed = 0;
      for (const chapter of chapters) {
        if (signal.aborted) break;
        const total = verseCount(chapter);
        setState((s) => ({ ...s, active: { chapter, done: 0, total }, error: null }));
        try {
          const result = await downloadChapterAudio(chapter, audioStore, AUDIO_SOURCE, {
            signal,
            onProgress: (p) => setState((s) => ({ ...s, active: { chapter, done: p.done, total } })),
          });
          failed += result.failed.length;
        } catch (e) {
          setState((s) => ({ ...s, active: null, error: e instanceof Error ? e.message : 'The download failed.' }));
          await refresh();
          return;
        }
        await refresh();
      }
      setState((s) => ({ ...s, active: null, error: failed ? `${failed} recording${failed === 1 ? '' : 's'} could not be saved. Check your connection and try again.` : null }));
      await refresh();
    },
    [refresh],
  );

  return {
    ...state,
    downloadChapter: (chapter: number) => run([chapter]),
    downloadAll: () => run(CHAPTER_VERSE_COUNTS.map((_, i) => i + 1).filter((c) => state.saved[c - 1] < verseCount(c))),
    cancel: () => {
      abort.current.aborted = true;
    },
    removeChapter: async (chapter: number) => {
      await audioStore.removeChapter(chapter);
      await refresh();
    },
    removeAll: async () => {
      await audioStore.clear();
      await refresh();
    },
  };
}
