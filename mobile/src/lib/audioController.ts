import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import type { AudioPlayer } from 'expo-audio';
import NetInfo from '@react-native-community/netinfo';
import { RECITATION_TIMEOUT_MS } from '@shared/audio.ts';
import type { RecitationResult } from '@shared/audio.ts';
import { actionAfterEnd, audioUrlFor, playerPrefs } from '@shared/player.ts';
import type { PlayerRate, VerseRef } from '@shared/player.ts';
import { AUDIO_SOURCE, audioStore } from './audioLibrary.ts';
import { OFFLINE_DOWNLOADS } from './features.ts';

export type PlayerStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

export interface PlaybackState {
  /** The shloka being heard (null when nothing has been started). */
  chapter: number | null;
  verse: number | null;
  status: PlayerStatus;
  position: number;
  duration: number;
  error: string | null;
  /** Started from "Listen to the whole adhyay": keeps going to the end of the chapter. */
  chapterMode: boolean;
  /** Bumped when a recording has been saved for offline use, so screens can re-check. */
  savedTick: number;
}

const IDLE: PlaybackState = { chapter: null, verse: null, status: 'idle', position: 0, duration: 0, error: null, chapterMode: false, savedTick: 0 };

/**
 * The one chanting player of the app. It lives outside the screens, so a recording keeps playing while
 * the reader moves between screens; the mini player and the verse and chapter cards all show this state.
 */
let state: PlaybackState = IDLE;
const listeners = new Set<() => void>();
const advanceListeners = new Set<(change: { from: VerseRef; to: VerseRef }) => void>();

let player: AudioPlayer | null = null;
let unsubscribe: (() => void) | null = null;
let run = 0; // bumped on every start/stop so late events from an earlier recording are ignored

function set(patch: Partial<PlaybackState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function release() {
  unsubscribe?.();
  unsubscribe = null;
  const p = player;
  player = null;
  if (!p) return;
  try {
    p.pause();
    p.remove();
  } catch {
    /* already released */
  }
}

function stop() {
  run++;
  release();
  state = { ...IDLE, savedTick: state.savedTick };
  listeners.forEach((l) => l());
}

async function isOnline(): Promise<boolean> {
  try {
    const s = await NetInfo.fetch();
    return s.isConnected !== false && s.isInternetReachable !== false;
  } catch {
    return true;
  }
}

async function play(chapter: number, verse: number, opts: { chapterMode?: boolean } = {}): Promise<RecitationResult> {
  const remote = audioUrlFor(chapter, verse, AUDIO_SOURCE);
  const mine = ++run;
  release();
  set({ chapter, verse, status: 'loading', position: 0, duration: 0, error: null, chapterMode: !!opts.chapterMode });

  let src: string | null = null;
  try {
    src = await audioStore.localUrl(chapter, verse);
  } catch {
    src = null;
  }
  const fromCache = src !== null;
  if (!src && remote && (await isOnline())) src = remote;
  if (run !== mine) return 'cancelled';
  if (!src) {
    set({ status: 'idle' });
    return 'failed';
  }

  try {
    // Chanting should be heard even when the phone's ring switch is on silent.
    await setAudioModeAsync({ playsInSilentMode: true });
  } catch {
    /* not fatal: the default audio mode still plays */
  }
  if (run !== mine) return 'cancelled';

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
      if (run !== mine) return settle('cancelled');
      release();
      set({ status: 'idle' });
      settle('failed');
    };
    const timer = setTimeout(fail, RECITATION_TIMEOUT_MS);

    let p: AudioPlayer;
    try {
      p = createAudioPlayer(src, { updateInterval: 250 });
    } catch {
      return fail();
    }
    player = p;
    const subscription = p.addListener('playbackStatusUpdate', (s) => {
      if (run !== mine) return settle('cancelled');
      if (s.error) {
        if (!started) return fail();
        release();
        set({ status: 'error', error: 'The chanting recording stopped because the connection was lost.' });
        return;
      }
      const patch: Partial<PlaybackState> = { position: s.currentTime };
      if (s.duration > 0) patch.duration = s.duration;
      if (s.didJustFinish) {
        set(patch);
        const pr = playerPrefs.get();
        const next = actionAfterEnd({ repeat: pr.repeat, autoNext: state.chapterMode || pr.autoNext, chapter, verse });
        if (next.type === 'repeat') {
          void p.seekTo(0).then(() => p.play());
        } else if (next.type === 'next') {
          const chapterMode = state.chapterMode;
          advanceListeners.forEach((l) => l({ from: { chapter, verse }, to: { chapter: next.chapter, verse: next.verse } }));
          void play(next.chapter, next.verse, { chapterMode }).then((result) => {
            if (result === 'failed') set({ status: 'error', error: 'The next recording could not be played. Check your connection and try again.' });
          });
        } else {
          stop();
        }
        return;
      }
      if (s.playing) {
        set({ ...patch, status: 'playing' });
        if (!started) {
          started = true;
          settle('started');
          // Keep a copy for offline use while the verse is being heard (best effort). Off while downloads are
          // switched off: the second download competes with the stream for the connection and made it stall.
          if (OFFLINE_DOWNLOADS && !fromCache && remote) {
            void audioStore
              .save(chapter, verse, remote)
              .then(() => set({ savedTick: state.savedTick + 1 }))
              .catch(() => undefined);
          }
        }
      } else if (started) {
        set({ ...patch, status: s.isBuffering ? 'loading' : 'paused' });
      } else {
        set(patch);
      }
    });
    unsubscribe = () => subscription.remove();
    p.play();
    p.setPlaybackRate(playerPrefs.get().rate);
  });
}

export const audioController = {
  getState: () => state,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  /** Called when playback moves on by itself to the next shloka, so a screen showing the old one can follow. */
  onAdvance(listener: (change: { from: VerseRef; to: VerseRef }) => void) {
    advanceListeners.add(listener);
    return () => {
      advanceListeners.delete(listener);
    };
  },
  play,
  stop,
  pause() {
    player?.pause();
  },
  resume() {
    player?.play();
  },
  restart() {
    const p = player;
    if (!p) return;
    set({ position: 0 });
    void p.seekTo(0).then(() => p.play());
  },
  seek(seconds: number) {
    const p = player;
    if (!p) return;
    const t = Math.max(0, seconds);
    set({ position: t });
    void p.seekTo(t);
  },
  /** Keep going to the end of the chapter (or stop doing so) without restarting the shloka. */
  setChapterMode(on: boolean) {
    if (on && playerPrefs.get().repeat === 'one') playerPrefs.set({ repeat: 'off' });
    set({ chapterMode: on });
  },
  setRate(rate: PlayerRate) {
    playerPrefs.set({ rate });
    try {
      player?.setPlaybackRate(playerPrefs.get().rate);
    } catch {
      /* the next recording picks the rate up */
    }
  },
};
