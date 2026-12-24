import { RECITATION_FAILED_MESSAGE, RECITATION_TIMEOUT_MS } from '@shared/audio.ts'
import type { RecitationResult } from '@shared/audio.ts'
import { actionAfterEnd, audioUrlFor, playerPrefs } from '@shared/player.ts'
import type { PlayerRate, VerseRef } from '@shared/player.ts'
import { AUDIO_SOURCE, audioStore } from './audioLibrary.ts'

export type PlayerStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error'

export interface PlaybackState {
  /** The shloka being heard (null when nothing has been started). */
  chapter: number | null
  verse: number | null
  status: PlayerStatus
  position: number
  duration: number
  error: string | null
  /** Started from "Listen to the whole adhyay": keeps going to the end of the chapter. */
  chapterMode: boolean
  /** Bumped when a recording has been saved for offline use, so screens can re-check. */
  savedTick: number
}

const IDLE: PlaybackState = { chapter: null, verse: null, status: 'idle', position: 0, duration: 0, error: null, chapterMode: false, savedTick: 0 }

/**
 * The one chanting player of the app. It lives outside the screens, so a recording keeps playing while
 * the reader moves between pages; the mini player and the verse and chapter cards all show this state.
 */
let state: PlaybackState = IDLE
const listeners = new Set<() => void>()
const advanceListeners = new Set<(change: { from: VerseRef; to: VerseRef }) => void>()

let audio: HTMLAudioElement | null = null
let blobUrl: string | null = null
let run = 0 // bumped on every start/stop so late events from an earlier recording are ignored

function set(patch: Partial<PlaybackState>) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

function release() {
  const a = audio
  audio = null
  if (a) {
    a.onended = a.onerror = a.onplaying = a.onpause = a.onwaiting = a.ontimeupdate = a.ondurationchange = a.onloadedmetadata = null
    a.pause()
    a.removeAttribute('src')
    a.load()
  }
  if (blobUrl) {
    URL.revokeObjectURL(blobUrl)
    blobUrl = null
  }
}

/** The recording could not start: keep the shloka selected and say why, so every screen can offer "Try again". */
function fail() {
  set({ status: 'error', error: RECITATION_FAILED_MESSAGE[navigator.onLine ? 'unavailable' : 'offline'] })
  return 'failed' as const
}

function stop() {
  run++
  release()
  state = { ...IDLE, savedTick: state.savedTick }
  listeners.forEach((l) => l())
}

async function play(chapter: number, verse: number, opts: { chapterMode?: boolean } = {}): Promise<RecitationResult> {
  const remote = audioUrlFor(chapter, verse, AUDIO_SOURCE)
  const mine = ++run
  release()
  // Listening to the whole chapter and repeating one shloka cannot both be on; the chapter wins.
  if (opts.chapterMode && playerPrefs.get().repeat === 'one') playerPrefs.set({ repeat: 'off' })
  set({ chapter, verse, status: 'loading', position: 0, duration: 0, error: null, chapterMode: !!opts.chapterMode })

  let src: string | null = null
  try {
    src = await audioStore.localUrl(chapter, verse)
  } catch {
    src = null
  }
  if (run !== mine) {
    if (src) URL.revokeObjectURL(src)
    return 'cancelled'
  }
  const fromCache = src !== null
  if (src) blobUrl = src
  else if (remote && navigator.onLine) src = remote
  if (!src) return fail()

  const a = new Audio()
  audio = a
  const rate = playerPrefs.get().rate
  a.defaultPlaybackRate = rate // survives the load that setting src triggers
  a.src = src
  a.playbackRate = rate
  a.preload = 'auto'

  a.ondurationchange = a.onloadedmetadata = () => {
    if (run === mine && Number.isFinite(a.duration)) set({ duration: a.duration })
  }
  a.ontimeupdate = () => run === mine && set({ position: a.currentTime })
  a.onwaiting = () => run === mine && !a.paused && set({ status: 'loading' })
  a.onplaying = () => run === mine && set({ status: 'playing' })
  a.onpause = () => {
    if (run === mine && !a.ended) set({ status: 'paused' })
  }
  let started = false
  a.onerror = () => {
    // Before playback starts, a load error surfaces as a rejected play() below, which owns the failure.
    if (run !== mine || !started) return
    release()
    set({ status: 'error', error: 'The chanting recording stopped because the connection was lost.' })
  }
  a.onended = () => {
    if (run !== mine) return
    const p = playerPrefs.get()
    const next = actionAfterEnd({ repeat: p.repeat, autoNext: state.chapterMode || p.autoNext, chapter, verse })
    if (next.type === 'repeat') {
      a.currentTime = 0
      void a.play().catch(() => undefined)
    } else if (next.type === 'next') {
      const chapterMode = state.chapterMode
      advanceListeners.forEach((l) => l({ from: { chapter, verse }, to: { chapter: next.chapter, verse: next.verse } }))
      void play(next.chapter, next.verse, { chapterMode }).then((result) => {
        if (result === 'failed') set({ status: 'error', error: 'The next recording could not be played. Check your connection and try again.' })
      })
    } else {
      stop()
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
    if (run !== mine) return 'cancelled'
    release()
    return fail()
  }
  window.clearTimeout(timer)
  if (run !== mine) return 'cancelled'
  started = true
  set({ status: 'playing' })

  // Keep a copy for offline use while the verse is being heard (best effort).
  if (!fromCache && remote) {
    void audioStore
      .save(chapter, verse, remote)
      .then(() => set({ savedTick: state.savedTick + 1 }))
      .catch(() => undefined)
  }
  return 'started'
}

export const audioController = {
  getState: () => state,
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
  /** Called when playback moves on by itself to the next shloka, so a screen showing the old one can follow. */
  onAdvance(listener: (change: { from: VerseRef; to: VerseRef }) => void) {
    advanceListeners.add(listener)
    return () => {
      advanceListeners.delete(listener)
    }
  },
  play,
  stop,
  /** Keep going to the end of the chapter (or stop doing so) without restarting the shloka. */
  setChapterMode(on: boolean) {
    if (on && playerPrefs.get().repeat === 'one') playerPrefs.set({ repeat: 'off' })
    set({ chapterMode: on })
  },
  pause() {
    audio?.pause()
  },
  resume() {
    void audio?.play().catch(() => undefined)
  },
  restart() {
    const a = audio
    if (!a) return
    a.currentTime = 0
    set({ position: 0 })
    void a.play().catch(() => undefined)
  },
  seek(seconds: number) {
    const a = audio
    if (!a) return
    a.currentTime = Math.max(0, Math.min(seconds, Number.isFinite(a.duration) ? a.duration : seconds))
    set({ position: a.currentTime })
  },
  setRate(rate: PlayerRate) {
    playerPrefs.set({ rate })
    if (audio) audio.defaultPlaybackRate = audio.playbackRate = playerPrefs.get().rate
  },
}
