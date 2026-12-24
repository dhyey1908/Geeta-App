import { useCallback, useEffect, useRef, useState } from 'react'
import { RECITATION_RATE, RECITATION_TIMEOUT_MS } from '@shared/audio.ts'
import type { RecitationResult, RecitationState, SpeechSpeed } from '@shared/audio.ts'

/** Streams a chanting recording with an <audio> element. Only one recording plays at a time. */
export function useRecitation() {
  const [state, setState] = useState<RecitationState>({ status: 'idle' })
  const audio = useRef<HTMLAudioElement | null>(null)
  // Bumped on every play/stop so a late callback from an earlier recording can tell it is stale.
  const run = useRef(0)

  const release = useCallback(() => {
    const a = audio.current
    audio.current = null
    if (!a) return
    a.onended = null
    a.onerror = null
    a.pause()
    a.removeAttribute('src')
    a.load()
  }, [])

  const stop = useCallback(() => {
    run.current++
    release()
    setState({ status: 'idle' })
  }, [release])

  // Never keep playing after the verse changes or the page is closed.
  useEffect(
    () => () => {
      run.current++
      release()
    },
    [release],
  )

  const play = useCallback(
    async (url: string, speed: SpeechSpeed): Promise<RecitationResult> => {
      const mine = ++run.current
      release()
      setState({ status: 'loading' })

      const a = new Audio()
      audio.current = a
      const rate = RECITATION_RATE[speed]
      a.defaultPlaybackRate = rate // survives the load that setting src triggers
      a.src = url
      a.playbackRate = rate

      let timer = 0
      try {
        await Promise.race([
          a.play(),
          new Promise<never>((_, reject) => {
            timer = window.setTimeout(() => reject(new Error('timeout')), RECITATION_TIMEOUT_MS)
          }),
        ])
      } catch {
        window.clearTimeout(timer)
        if (run.current !== mine) return 'cancelled'
        release()
        setState({ status: 'idle' })
        return 'failed'
      }
      window.clearTimeout(timer)
      if (run.current !== mine) return 'cancelled'

      a.onended = () => {
        if (run.current !== mine) return
        release()
        setState({ status: 'idle' })
      }
      a.onerror = () => {
        if (run.current !== mine) return
        release()
        setState({ status: 'error', message: 'The chanting recording stopped because the connection was lost.' })
      }
      setState({ status: 'playing' })
      return 'started'
    },
    [release],
  )

  return { state, play, stop }
}
