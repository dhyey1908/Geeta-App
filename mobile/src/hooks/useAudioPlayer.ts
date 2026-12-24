import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { RecitationResult } from '@shared/audio.ts';
import { playerPrefs } from '@shared/player.ts';
import type { PlayerRate, RepeatMode, VerseRef } from '@shared/player.ts';
import { audioController } from '../lib/audioController.ts';
import type { PlaybackState, PlayerStatus } from '../lib/audioController.ts';
import { audioStore } from '../lib/audioLibrary.ts';

export type { PlayerStatus };

/**
 * One value out of the app-wide playback state. The position changes four times a second, so a screen that
 * only needs "which shloka is playing" reads it through this and re-renders only when that value changes
 * (the selector must return a plain value such as a number, string or boolean).
 */
export function usePlayback<T extends string | number | boolean | null>(select: (state: PlaybackState) => T): T {
  return useSyncExternalStore(audioController.subscribe, () => select(audioController.getState()));
}

/**
 * The chanting player as seen from one verse: play / pause / restart / seek, speed, repeat, automatic
 * continuation through a chapter, and offline copies. The recording itself belongs to the app-wide
 * controller, so it keeps playing when the reader leaves this screen; the verse shows as idle while
 * another shloka is the one being heard.
 *
 * `onNavigate` lets a screen follow along when playback moves on to the next shloka by itself.
 */
export function useAudioPlayer(chapter: number, verse: number, onNavigate?: (ref: VerseRef) => void, opts: { alwaysContinue?: boolean } = {}) {
  const prefs = useSyncExternalStore(playerPrefs.subscribe, playerPrefs.get);
  const pb = useSyncExternalStore(audioController.subscribe, audioController.getState);
  const [offlineCopy, setOfflineCopy] = useState(false);
  const mine = pb.chapter === chapter && pb.verse === verse;
  const status: PlayerStatus = mine ? pb.status : 'idle';

  const latest = useRef({ chapter, verse, onNavigate });
  latest.current = { chapter, verse, onNavigate };

  // Learn whether this verse is saved offline (again after a recording was saved while listening).
  useEffect(() => {
    let live = true;
    void audioStore.has(chapter, verse).then((has) => live && setOfflineCopy(has));
    return () => {
      live = false;
    };
  }, [chapter, verse, pb.savedTick]);

  // Follow playback when it moves on to the next shloka by itself.
  useEffect(
    () =>
      audioController.onAdvance(({ from, to }) => {
        const l = latest.current;
        if (l.chapter === from.chapter && l.verse === from.verse) l.onNavigate?.(to);
      }),
    [],
  );

  const play = useCallback(
    (): Promise<RecitationResult> => audioController.play(latest.current.chapter, latest.current.verse, { chapterMode: !!opts.alwaysContinue }),
    [opts.alwaysContinue],
  );
  const stop = useCallback(() => {
    const s = audioController.getState();
    if (s.chapter === latest.current.chapter && s.verse === latest.current.verse) audioController.stop();
  }, []);
  const pause = useCallback(() => audioController.pause(), []);
  const resume = useCallback(() => audioController.resume(), []);
  const toggle = useCallback(() => {
    if (!mine || status === 'idle' || status === 'error') void play();
    else if (status === 'paused') audioController.resume();
    else audioController.pause();
  }, [mine, status, play]);
  const restart = useCallback(() => {
    if (mine) audioController.restart();
    else void play();
  }, [mine, play]);
  const seek = useCallback(
    (seconds: number) => {
      if (mine) audioController.seek(seconds);
    },
    [mine],
  );

  const setRate = useCallback((rate: PlayerRate) => audioController.setRate(rate), []);
  const setRepeat = useCallback((repeat: RepeatMode) => playerPrefs.set({ repeat }), []);
  const setAutoNext = useCallback((autoNext: boolean) => playerPrefs.set({ autoNext }), []);

  return {
    status,
    position: mine ? pb.position : 0,
    duration: mine ? pb.duration : 0,
    error: mine ? pb.error : null,
    offlineCopy,
    rate: prefs.rate,
    repeat: prefs.repeat,
    autoNext: prefs.autoNext,
    play,
    pause,
    resume,
    toggle,
    restart,
    seek,
    stop,
    setRate,
    setRepeat,
    setAutoNext,
  };
}

export type AudioPlayerApi = ReturnType<typeof useAudioPlayer>;
