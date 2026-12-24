import { useCallback, useEffect, useRef, useState } from 'react'
import { SPEECH_FALLBACK_NOTE, SPEECH_RATE, noVoiceMessage, resolveSpeechLocale, splitForSpeech } from '@shared/audio.ts'
import type { SpeechSource, SpeechSpeed } from '@shared/audio.ts'

export type SpeechState = { status: 'idle' } | { status: 'speaking'; note: string } | { status: 'error'; message: string }

export function speechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
}

/** Browsers load their voice list asynchronously; wait briefly for it. */
function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  const synth = window.speechSynthesis
  const now = synth.getVoices()
  if (now.length > 0) return Promise.resolve(now)
  return new Promise((resolve) => {
    const done = () => {
      synth.removeEventListener('voiceschanged', done)
      window.clearTimeout(timer)
      resolve(synth.getVoices())
    }
    const timer = window.setTimeout(done, 1200)
    synth.addEventListener('voiceschanged', done)
  })
}

const canonical = (code: string) => code.replace(/_/g, '-').toLowerCase()

/** Reads text aloud with the browser's speech synthesis, one sentence at a time. */
export function useSpeech() {
  const [state, setState] = useState<SpeechState>({ status: 'idle' })
  // Bumped on every play/stop so callbacks from an earlier utterance can tell they are stale.
  const run = useRef(0)

  const stop = useCallback(() => {
    run.current++
    if (speechSupported()) window.speechSynthesis.cancel()
    setState({ status: 'idle' })
  }, [])

  // Never keep talking after the page is closed or the verse changes.
  useEffect(
    () => () => {
      run.current++
      if (speechSupported()) window.speechSynthesis.cancel()
    },
    [],
  )

  const play = useCallback(async (text: string, source: SpeechSource, speed: SpeechSpeed) => {
    if (!speechSupported()) {
      setState({ status: 'error', message: 'This browser cannot read text aloud.' })
      return
    }
    const mine = ++run.current
    const synth = window.speechSynthesis
    synth.cancel()

    const chunks = splitForSpeech(text)
    if (chunks.length === 0) {
      setState({ status: 'error', message: 'There is nothing to read for this selection.' })
      return
    }

    const voices = await loadVoices()
    if (run.current !== mine) return

    const resolved = resolveSpeechLocale(source, voices.map((v) => v.lang))
    if (!resolved) {
      setState({ status: 'error', message: noVoiceMessage(source) })
      return
    }
    const voice = voices.find((v) => canonical(v.lang) === canonical(resolved.locale))

    setState({ status: 'speaking', note: resolved.exact ? '' : SPEECH_FALLBACK_NOTE[source] })
    const speakAt = (i: number) => {
      if (run.current !== mine) return
      if (i >= chunks.length) {
        setState({ status: 'idle' })
        return
      }
      const utterance = new SpeechSynthesisUtterance(chunks[i])
      utterance.lang = resolved.locale
      if (voice) utterance.voice = voice
      utterance.rate = SPEECH_RATE[speed]
      utterance.onend = () => speakAt(i + 1)
      utterance.onerror = (e) => {
        // Cancelling (Stop, or starting something else) reports an error event; that is not a failure.
        if (run.current !== mine || e.error === 'canceled' || e.error === 'interrupted') return
        setState({ status: 'error', message: 'The browser could not read this aloud.' })
      }
      synth.speak(utterance)
    }
    speakAt(0)
  }, [])

  return { state, play, stop, supported: speechSupported() }
}
