import { useCallback, useEffect, useRef, useState } from 'react';
import { verseCount } from '@shared/constants.ts';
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
