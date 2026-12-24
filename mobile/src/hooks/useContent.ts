import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { Chapter, DailyShloka, Verse } from '@shared/types.ts';
import { gujaratiSource } from '@shared/verseContent.ts';
import { isUsableGujarati } from '@shared/gujarati.ts';
import type { GujaratiFailureReason } from '@shared/gujarati.ts';
import { localDateKey, msUntilNextDay } from '@shared/daily.ts';
import { content, gujarati, kv, loadDailyShloka, searchIndex } from '../services/index.ts';

export function errorMessage(err: unknown, fallback = 'Something went wrong.'): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

export function useChapters() {
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    content
      .getChapters()
      .then((data) => !cancelled && setChapters(data))
      .catch((err) => !cancelled && setError(errorMessage(err, 'Failed to load chapters.')))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  return { chapters, loading, error, retry: () => setAttempt((n) => n + 1) };
}

export function useVerse(chapter: number, verse: number) {
  const [data, setData] = useState<Verse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    content
      .getVerse(chapter, verse)
      .then((v) => {
        if (!cancelled) setData(v);
      })
      .catch((err) => {
        if (!cancelled) {
          setData(null);
          setError(errorMessage(err, 'Could not load this verse.'));
        }
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [chapter, verse, attempt]);

  const current = data && data.chapter === chapter && data.verse === verse ? data : null;
  return { verse: current, loading, error, retry: () => setAttempt((n) => n + 1) };
}

export type GujaratiState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; text: string }
  | { status: 'error'; message: string; reason: GujaratiFailureReason };

/** Machine-translated Gujarati for a verse; only requests the network when `enabled`. */
export function useGujarati(verse: Verse | null, enabled: boolean) {
  const [state, setState] = useState<GujaratiState>({ status: 'idle' });
  const [attempt, setAttempt] = useState(0);
  const forceRef = useRef(false);

  useEffect(() => {
    if (!verse || !enabled) {
      setState({ status: 'idle' });
      return;
    }
    let cancelled = false;
    setState({ status: 'loading' });
    const force = forceRef.current;
    forceRef.current = false;
    gujarati.translate(verse.chapter, verse.verse, gujaratiSource(verse), { force }).then((result) => {
      if (cancelled) return;
      if (result.ok) {
        setState({ status: 'ready', text: result.text });
        if (isUsableGujarati(result.text)) searchIndex.setGujarati(verse.chapter, verse.verse, result.text);
      } else {
        setState({ status: 'error', message: result.message, reason: result.reason });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [verse, enabled, attempt]);

  const retry = useCallback(() => {
    forceRef.current = true;
    setAttempt((n) => n + 1);
  }, []);
  return { state, retry };
}

/** The shloka of the day. Persists the selection and rolls over when the local date changes. */
export function useDailyShloka(): DailyShloka | null {
  const [daily, setDaily] = useState<DailyShloka | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      loadDailyShloka(kv, localDateKey()).then((d) => {
        if (!cancelled) setDaily((prev) => (prev && prev.date === d.date ? prev : d));
      });
    };
    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        refresh();
        schedule();
      }, msUntilNextDay());
    };
    refresh();
    schedule();
    // Timers are suspended while the app is backgrounded, so re-check when it returns.
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        refresh();
        schedule();
      }
    });
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      sub.remove();
    };
  }, []);

  return daily;
}
