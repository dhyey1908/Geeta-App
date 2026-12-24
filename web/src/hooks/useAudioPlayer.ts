import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { RECITATION_TIMEOUT_MS } from '@shared/audio.ts'
import type { RecitationResult } from '@shared/audio.ts'
import { actionAfterEnd, audioUrlFor, playerPrefs, requestAutoplay } from '@shared/player.ts'
import type { PlayerRate, RepeatMode, VerseRef } from '@shared/player.ts'
import { AUDIO_SOURCE, audioStore } from '../lib/audioLibrary.ts'

export type PlayerStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error'

/**
 * Plays the chanting recording of one verse with an <audio> element: play / pause / restart / seek,
 * speed, repeat, automatic continuation through a chapter, and offline copies. The recording is
 * stopped when the verse changes or the screen goes away.
 */
export function useAudioPlayer(chapter: number, verse: number, onNavigate?: (ref: VerseRef) => void, opts: { alwaysContinue?: boolean } = {}) {
  const prefs = useSyncExternalStore(playerPrefs.subscribe, playerPrefs.get)
  const [status, setStatus] = useState<PlayerStatus>('idle')
  const [position, setPosition] = useState(0)
  const [duration, setDuration] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [offlineCopy, setOfflineCopy] = useState(false)

  const audio = useRef<HTMLAudioElement | null>(null)
  const blobUrl = useRef<string | null>(null)
  const run = useRef(0) // bumped on every start/stop so late events from an earlier recording are ignored
  const alwaysContinue = !!opts.alwaysContinue
  const latest = useRef({ prefs, chapter, verse, onNavigate, alwaysContinue })
  latest.current = { prefs, chapter, verse, onNavigate, alwaysContinue }

  const release = useCallback(() => {
    const a = audio.current
    audio.current = null
    if (a) {
      a.onended = a.onerror = a.onplaying = a.onpause = a.onwaiting = a.ontimeupdate = a.ondurationchange = a.onloadedmetadata = null
      a.pause()
      a.removeAttribute('src')
      a.load()
    }
    if (blobUrl.current) {
      URL.revokeObjectURL(blobUrl.current)
      blobUrl.current = null
    }
  }, [])

  const stop = useCallback(() => {
    run.current++
    release()
    setStatus('idle')
    setPosition(0)
    setError(null)
  }, [release])

  // Stop when the verse changes or the screen is closed; also learn whether this verse is saved offline.
  useEffect(() => {
    let live = true
    setDuration(0)
    void audioStore.has(chapter, verse).then((has) => live && setOfflineCopy(has))
    return () => {
      live = false
      stop()
    }
  }, [chapter, verse, stop])

  const play = useCallback(async (): Promise<RecitationResult> => {
    const { chapter: ch, verse: vs } = latest.current
    const remote = audioUrlFor(ch, vs, AUDIO_SOURCE)
    const mine = ++run.current
    release()
    setError(null)
    setPosition(0)
    setStatus('loading')

    let src: string | null = null
    try {
      src = await audioStore.localUrl(ch, vs)
    } catch {
      src = null
    }
    if (run.current !== mine) {
      if (src) URL.revokeObjectURL(src)
      return 'cancelled'
    }
    const fromCache = src !== null
    if (src) blobUrl.current = src
    else if (remote && navigator.onLine) src = remote
    if (!src) {
      setStatus('idle')
      return 'failed'
    }

    const a = new Audio()
    audio.current = a
    const rate = latest.current.prefs.rate
    a.defaultPlaybackRate = rate // survives the load that setting src triggers
    a.src = src
    a.playbackRate = rate
    a.preload = 'auto'

    a.ondurationchange = a.onloadedmetadata = () => {
      if (run.current === mine && Number.isFinite(a.duration)) setDuration(a.duration)
    }
    a.ontimeupdate = () => run.current === mine && setPosition(a.currentTime)
    a.onwaiting = () => run.current === mine && !a.paused && setStatus('loading')
    a.onplaying = () => run.current === mine && setStatus('playing')
    a.onpause = () => {
      if (run.current === mine && !a.ended) setStatus('paused')
    }
    let started = false
    a.onerror = () => {
      // Before playback starts, a load error surfaces as a rejected play() below, which owns the fallback.
      if (run.current !== mine || !started) return
      release()
      setStatus('error')
      setError('The chanting recording stopped because the connection was lost.')
    }
    a.onended = () => {
      if (run.current !== mine) return
      const { prefs: p, chapter: c, verse: v, onNavigate: go, alwaysContinue: always } = latest.current
      const next = actionAfterEnd({ repeat: p.repeat, autoNext: (always || p.autoNext) && !!go, chapter: c, verse: v })
      if (next.type === 'repeat') {
        a.currentTime = 0
        void a.play().catch(() => undefined)
      } else if (next.type === 'next') {
        requestAutoplay(next.chapter, next.verse)
        go?.({ chapter: next.chapter, verse: next.verse })
      } else {
        release()
        setStatus('idle')
        setPosition(0)
      }
    }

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
      setStatus('idle')
      return 'failed'
    }
    window.clearTimeout(timer)
    if (run.current !== mine) return 'cancelled'
    started = true
    setStatus('playing')

    // Keep a copy for offline use while the verse is being heard (best effort).
    if (!fromCache && remote) {
      void audioStore
        .save(ch, vs, remote)
        .then(() => latest.current.chapter === ch && latest.current.verse === vs && setOfflineCopy(true))
        .catch(() => undefined)
    }
    return 'started'
  }, [release])

  const pause = useCallback(() => audio.current?.pause(), [])
  const resume = useCallback(() => void audio.current?.play().catch(() => undefined), [])
  const toggle = useCallback(() => {
    const a = audio.current
    if (a && !a.paused) a.pause()
    else if (a && status === 'paused') void a.play().catch(() => undefined)
    else void play()
  }, [play, status])
  const restart = useCallback(() => {
    const a = audio.current
    if (!a) return void play()
    a.currentTime = 0
    setPosition(0)
    void a.play().catch(() => undefined)
  }, [play])
  const seek = useCallback((seconds: number) => {
    const a = audio.current
    if (!a) return
    a.currentTime = Math.max(0, Math.min(seconds, Number.isFinite(a.duration) ? a.duration : seconds))
    setPosition(a.currentTime)
  }, [])

  const setRate = useCallback((rate: PlayerRate) => {
    playerPrefs.set({ rate })
    const a = audio.current
    if (a) a.defaultPlaybackRate = a.playbackRate = playerPrefs.get().rate
  }, [])
  const setRepeat = useCallback((repeat: RepeatMode) => playerPrefs.set({ repeat }), [])
  const setAutoNext = useCallback((autoNext: boolean) => playerPrefs.set({ autoNext }), [])

  return { status, position, duration, error, offlineCopy, rate: prefs.rate, repeat: prefs.repeat, autoNext: prefs.autoNext, play, pause, resume, toggle, restart, seek, stop, setRate, setRepeat, setAutoNext }
}

export type AudioPlayerApi = ReturnType<typeof useAudioPlayer>
