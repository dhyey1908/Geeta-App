import { useCallback, useEffect, useRef, useState } from 'react';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import type { AudioPlayer } from 'expo-audio';
import { RECITATION_RATE, RECITATION_TIMEOUT_MS } from '@shared/audio.ts';
import type { RecitationResult, RecitationState, SpeechSpeed } from '@shared/audio.ts';

/** Streams a chanting recording with expo-audio. Only one recording plays at a time. */
export function useRecitation() {
  const [state, setState] = useState<RecitationState>({ status: 'idle' });
  const player = useRef<AudioPlayer | null>(null);
  const unsubscribe = useRef<(() => void) | null>(null);
  // Bumped on every play/stop so a late callback from an earlier recording can tell it is stale.
  const run = useRef(0);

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
    setState({ status: 'idle' });
  }, [release]);

  // Never keep playing after the verse screen is gone.
  useEffect(
    () => () => {
      run.current++;
      release();
    },
    [release],
  );

  const play = useCallback(
    async (url: string, speed: SpeechSpeed): Promise<RecitationResult> => {
      const mine = ++run.current;
      release();
      setState({ status: 'loading' });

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
          setState({ status: 'idle' });
          settle('failed');
        };
        const timer = setTimeout(fail, RECITATION_TIMEOUT_MS);

        let p: AudioPlayer;
        try {
          p = createAudioPlayer(url);
        } catch {
          return fail();
        }
        player.current = p;
        const subscription = p.addListener('playbackStatusUpdate', (status) => {
          if (run.current !== mine) return settle('cancelled');
          if (status.error) {
            if (!started) return fail();
            release();
            setState({ status: 'error', message: 'The chanting recording stopped because the connection was lost.' });
            return;
          }
          if (!started && status.playing) {
            started = true;
            setState({ status: 'playing' });
            settle('started');
          } else if (started && status.didJustFinish) {
            release();
            setState({ status: 'idle' });
          }
        });
        unsubscribe.current = () => subscription.remove();
        p.play();
        p.setPlaybackRate(RECITATION_RATE[speed]);
      });
    },
    [release],
  );

  return { state, play, stop };
}
