import { useCallback, useEffect, useRef, useState } from 'react';
import * as Speech from 'expo-speech';
import { SPEECH_FALLBACK_NOTE, SPEECH_RATE, noVoiceMessage, resolveSpeechLocale, splitForSpeech } from '@shared/audio.ts';
import type { SpeechSource, SpeechSpeed } from '@shared/audio.ts';

export type SpeechState = { status: 'idle' } | { status: 'speaking'; note: string } | { status: 'error'; message: string };

/** Reads text aloud with the device's text-to-speech engine, one sentence at a time. */
export function useSpeech() {
  const [state, setState] = useState<SpeechState>({ status: 'idle' });
  // Bumped on every play/stop so callbacks from an earlier utterance can tell they are stale.
  const run = useRef(0);

  const stop = useCallback(() => {
    run.current++;
    void Speech.stop();
    setState({ status: 'idle' });
  }, []);

  // Never keep talking after the verse screen is gone.
  useEffect(
    () => () => {
      run.current++;
      void Speech.stop();
    },
    [],
  );

  const play = useCallback(async (text: string, source: SpeechSource, speed: SpeechSpeed) => {
    const mine = ++run.current;
    await Speech.stop();
    if (run.current !== mine) return;

    const chunks = splitForSpeech(text);
    if (chunks.length === 0) {
      setState({ status: 'error', message: 'There is nothing to read for this selection.' });
      return;
    }

    let languages: string[] = [];
    try {
      languages = (await Speech.getAvailableVoicesAsync()).map((v) => v.language);
    } catch {
      /* some devices cannot list voices; the engine will pick one */
    }
    if (run.current !== mine) return;

    const resolved = resolveSpeechLocale(source, languages);
    if (!resolved) {
      setState({ status: 'error', message: noVoiceMessage(source) });
      return;
    }

    setState({ status: 'speaking', note: resolved.exact ? '' : SPEECH_FALLBACK_NOTE[source] });
    const speakAt = (i: number) => {
      if (run.current !== mine) return;
      if (i >= chunks.length) {
        setState({ status: 'idle' });
        return;
      }
      Speech.speak(chunks[i], {
        language: resolved.locale,
        rate: SPEECH_RATE[speed],
        onDone: () => speakAt(i + 1),
        onError: () => {
          if (run.current === mine) setState({ status: 'error', message: 'The text-to-speech engine could not read this aloud.' });
        },
      });
    };
    speakAt(0);
  }, []);

  return { state, play, stop };
}
