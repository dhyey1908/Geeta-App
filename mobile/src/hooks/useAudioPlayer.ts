import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import type { AudioPlayer } from 'expo-audio';
import { RECITATION_TIMEOUT_MS } from '@shared/audio.ts';
import type { RecitationResult } from '@shared/audio.ts';
import { actionAfterEnd, audioUrlFor, playerPrefs, requestAutoplay } from '@shared/player.ts';
import type { PlayerRate, RepeatMode, VerseRef } from '@shared/player.ts';
import { useOnline } from './useStore.ts';
import { AUDIO_SOURCE, audioStore } from '../lib/audioLibrary.ts';

export type PlayerStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

/**
 * Plays the chanting recording of one verse with expo-audio: play / pause / restart / seek, speed,
 * repeat, automatic continuation through a chapter and offline copies. The recording is stopped
 * when the verse changes or the screen goes away.
 */
export function useAudioPlayer(chapter: number, verse: number, onNavigate?: (ref: VerseRef) => void, opts: { alwaysContinue?: boolean } = {}) {
  const prefs = useSyncExternalStore(playerPrefs.subscribe, playerPrefs.get);
  const online = useOnline();
  const [status, setStatus] = useState<PlayerStatus>('idle');
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [offlineCopy, setOfflineCopy] = useState(false);

  const player = useRef<AudioPlayer | null>(null);
  const unsubscribe = useRef<(() => void) | null>(null);
  const run = useRef(0); // bumped on every start/stop so late events from an earlier recording are ignored
  const alwaysContinue = !!opts.alwaysContinue;
  const latest = useRef({ prefs, chapter, verse, onNavigate, online, alwaysContinue });
  latest.current = { prefs, chapter, verse, onNavigate, online, alwaysContinue };

  const release = useCallback(() => {
    unsubscribe.current?.();
    unsubscribe.current = null;
    const p = player.current;
    player.current = null;
    if (!p) return;
    try {
      p.pause();
      p.remove();
    } catch {
      /* already released */
    }
  }, []);

  const stop = useCallback(() => {
    run.current++;
    release();
    setStatus('idle');
    setPosition(0);
    setError(null);
  }, [release]);

  // Stop when the verse changes or the screen is closed; also learn whether this verse is saved offline.
  useEffect(() => {
    let live = true;
    setDuration(0);
    void audioStore.has(chapter, verse).then((has) => live && setOfflineCopy(has));
    return () => {
      live = false;
      stop();
    };
  }, [chapter, verse, stop]);

  const play = useCallback(async (): Promise<RecitationResult> => {
    const { chapter: ch, verse: vs } = latest.current;
    const remote = audioUrlFor(ch, vs, AUDIO_SOURCE);
    const mine = ++run.current;
    release();
    setError(null);
    setPosition(0);
    setStatus('loading');

    let src: string | null = null;
    try {
      src = await audioStore.localUrl(ch, vs);
    } catch {
      src = null;
    }
    const fromCache = src !== null;
    if (!src && remote && latest.current.online) src = remote;
    if (run.current !== mine) return 'cancelled';
    if (!src) {
      setStatus('idle');
      return 'failed';
    }

    try {
      // Chanting should be heard even when the phone's ring switch is on silent.
      await setAudioModeAsync({ playsInSilentMode: true });
    } catch {
      /* not fatal: the default audio mode still plays */
    }
    if (run.current !== mine) return 'cancelled';

    return new Promise<RecitationResult>((resolve) => {
      let started = false;
      let settled = false;
      const settle = (result: RecitationResult) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(result);
      };
      const fail = () => {
        if (run.current !== mine) return settle('cancelled');
        release();
        setStatus('idle');
        settle('failed');
      };
      const timer = setTimeout(fail, RECITATION_TIMEOUT_MS);

      let p: AudioPlayer;
      try {
        p = createAudioPlayer(src, { updateInterval: 250 });
      } catch {
        return fail();
      }
      player.current = p;
      const subscription = p.addListener('playbackStatusUpdate', (s) => {
        if (run.current !== mine) return settle('cancelled');
        if (s.error) {
          if (!started) return fail();
          release();
          setStatus('error');
          setError('The chanting recording stopped because the connection was lost.');
          return;
        }
        if (s.duration > 0) setDuration(s.duration);
        setPosition(s.currentTime);
        if (s.didJustFinish) {
          const { prefs: pr, chapter: c, verse: v, onNavigate: go, alwaysContinue: always } = latest.current;
          const next = actionAfterEnd({ repeat: pr.repeat, autoNext: (always || pr.autoNext) && !!go, chapter: c, verse: v });
          if (next.type === 'repeat') {
            void p.seekTo(0).then(() => p.play());
          } else if (next.type === 'next') {
            requestAutoplay(next.chapter, next.verse);
            go?.({ chapter: next.chapter, verse: next.verse });
          } else {
            release();
            setStatus('idle');
            setPosition(0);
          }
          return;
        }
        if (s.playing) {
          setStatus('playing');
          if (!started) {
            started = true;
            settle('started');
            // Keep a copy for offline use while the verse is being heard (best effort).
            if (!fromCache && remote) {
              void audioStore
                .save(ch, vs, remote)
                .then(() => latest.current.chapter === ch && latest.current.verse === vs && setOfflineCopy(true))
                .catch(() => undefined);
            }
          }
        } else if (started) {
          setStatus(s.isBuffering ? 'loading' : 'paused');
        }
      });
      unsubscribe.current = () => subscription.remove();
      p.play();
      p.setPlaybackRate(latest.current.prefs.rate);
    });
  }, [release]);

  const pause = useCallback(() => player.current?.pause(), []);
  const resume = useCallback(() => player.current?.play(), []);
  const toggle = useCallback(() => {
    const p = player.current;
    if (p && status === 'playing') p.pause();
    else if (p && status === 'paused') p.play();
    else void play();
  }, [play, status]);
  const restart = useCallback(() => {
    const p = player.current;
    if (!p) return void play();
    setPosition(0);
    void p.seekTo(0).then(() => p.play());
  }, [play]);
  const seek = useCallback((seconds: number) => {
    const p = player.current;
    if (!p) return;
    const t = Math.max(0, seconds);
    setPosition(t);
    void p.seekTo(t);
  }, []);

  const setRate = useCallback((rate: PlayerRate) => {
    playerPrefs.set({ rate });
    try {
      player.current?.setPlaybackRate(playerPrefs.get().rate);
    } catch {
      /* the next recording picks the rate up */
    }
  }, []);
  const setRepeat = useCallback((repeat: RepeatMode) => playerPrefs.set({ repeat }), []);
  const setAutoNext = useCallback((autoNext: boolean) => playerPrefs.set({ autoNext }), []);

  return { status, position, duration, error, offlineCopy, rate: prefs.rate, repeat: prefs.repeat, autoNext: prefs.autoNext, play, pause, resume, toggle, restart, seek, stop, setRate, setRepeat, setAutoNext };
}

export type AudioPlayerApi = ReturnType<typeof useAudioPlayer>;
