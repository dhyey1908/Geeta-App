import { useCallback, useEffect, useRef, useState } from 'react'
import type { Verse } from '@shared/types.ts'
import { audioUrlFor, consumeAutoplay, requestAutoplay } from '@shared/player.ts'
import type { VerseRef } from '@shared/player.ts'
import { speechText } from '@shared/audio.ts'
import type { RecitationFallback, SpeechSource } from '@shared/audio.ts'
import { AUDIO_SOURCE } from '../lib/audioLibrary.ts'
import { useAudioPlayer } from './useAudioPlayer.ts'
import { useSpeech } from './useSpeech.ts'
import { useOnline } from './useStore.ts'

/**
 * Everything the verse screen needs to make the shloka audible: the chanting recording (with a device-voice
 * fallback when it cannot be played), reading the meaning aloud, and keeping on listening while the reader
 * steps to the neighbouring shloka. One instance per verse screen so only one voice is ever speaking.
 */
export function useVerseAudio(chapter: number, verseNum: number, verse: Verse | null, gujaratiText: string | null, onNavigate?: (ref: VerseRef) => void) {
  const speech = useSpeech()
  const online = useOnline()
  const player = useAudioPlayer(chapter, verseNum, onNavigate)
  const [fallback, setFallback] = useState<RecitationFallback | null>(null)

  const hasRecording = audioUrlFor(chapter, verseNum, AUDIO_SOURCE) !== null
  const speaking = speech.state.status === 'speaking'

  const startRecording = useCallback(async () => {
    speech.stop()
    setFallback(null)
    const result = await player.play()
    if (result !== 'failed') return
    setFallback(navigator.onLine ? 'unavailable' : 'offline')
  }, [player, speech])
  const startRef = useRef(startRecording)
  startRef.current = startRecording

  // Playback that was running when the reader stepped here continues on this shloka.
  useEffect(() => {
    if (!verse) return
    const timer = window.setTimeout(() => {
      if (consumeAutoplay(chapter, verseNum)) void startRef.current()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [chapter, verseNum, verse])

  /** Go to another shloka, carrying the listening along when the chanting is playing. */
  const step = (ref: VerseRef | null) => {
    if (!ref || !onNavigate) return
    if (player.status === 'playing' || player.status === 'loading') requestAutoplay(ref.chapter, ref.verse)
    onNavigate(ref)
  }

  const readAloud = (source: SpeechSource) => {
    if (!verse) return
    player.stop()
    setFallback(null)
    void speech.play(speechText(verse, source, gujaratiText), source, 'normal')
  }

  const toggleChanting = () => {
    if (speaking) speech.stop()
    if (player.status === 'playing' || player.status === 'loading') player.pause()
    else if (player.status === 'paused') player.resume()
    else void startRecording()
  }

  const recordingFailed = hasRecording && fallback !== null && !speaking && player.status !== 'playing' && player.status !== 'loading'
  return {
    chapter,
    verse: verseNum,
    player,
    speech,
    hasRecording,
    speaking,
    fallback,
    recordingFailed,
    notSaved: hasRecording && !online && !player.offlineCopy && !recordingFailed,
    startRecording,
    toggleChanting,
    readAloud,
    stopSpeech: speech.stop,
    step,
  }
}

export type VerseAudio = ReturnType<typeof useVerseAudio>
