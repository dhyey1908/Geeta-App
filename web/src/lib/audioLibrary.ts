import { resolveAudioSource } from '@shared/player.ts'
import type { AudioStore, AudioUsage } from '@shared/audioCache.ts'

/**
 * Where the chanting recordings are streamed from. Set VITE_AUDIO_BASE_URL to the host of the library
 * built by scripts/audio/build_audio.py (files laid out as 02/047.mp3); without it the public default is used.
 */
export const AUDIO_SOURCE = resolveAudioSource(import.meta.env.VITE_AUDIO_BASE_URL)

const CACHE_NAME = 'geeta-audio-v1'
/** Same-origin keys, so the saved files do not depend on which audio host is configured. */
const keyUrl = (chapter: number, verse: number) => `${location.origin}/__audio/${chapter}/${verse}.mp3`
const KEY_RE = /\/__audio\/(\d+)\/(\d+)\.mp3$/u
const AVERAGE_FILE_BYTES = 150 * 1024

const supported = typeof caches !== 'undefined'

async function open(): Promise<Cache | null> {
  if (!supported) return null
  try {
    return await caches.open(CACHE_NAME)
  } catch {
    return null
  }
}

/** Recordings saved in the browser's Cache Storage so they play without a connection. */
export const audioStore: AudioStore = {
  async has(chapter, verse) {
    const cache = await open()
    return !!cache && !!(await cache.match(keyUrl(chapter, verse)))
  },

  /** A blob: URL for a saved recording (the caller revokes it), or null. */
  async localUrl(chapter, verse) {
    const cache = await open()
    const res = cache ? await cache.match(keyUrl(chapter, verse)) : undefined
    if (!res) return null
    return URL.createObjectURL(await res.blob())
  },

  async save(chapter, verse, url) {
    const cache = await open()
    if (!cache) throw new Error('Offline storage is not available in this browser.')
    const res = await fetch(url, { mode: 'cors' })
    if (!res.ok || res.status !== 200) throw new Error(`Download failed (${res.status}).`)
    const type = res.headers.get('content-type') ?? ''
    if (type && !/audio|octet-stream/iu.test(type)) throw new Error('The server did not return audio.')
    await cache.put(keyUrl(chapter, verse), res)
  },

  async savedVerses(chapter) {
    const cache = await open()
    if (!cache) return []
    const verses: number[] = []
    for (const req of await cache.keys()) {
      const m = KEY_RE.exec(req.url)
      if (m && Number(m[1]) === chapter) verses.push(Number(m[2]))
    }
    return verses.sort((a, b) => a - b)
  },

  async removeChapter(chapter) {
    const cache = await open()
    if (!cache) return
    for (const req of await cache.keys()) {
      const m = KEY_RE.exec(req.url)
      if (m && Number(m[1]) === chapter) await cache.delete(req)
    }
  },

  async clear() {
    if (supported) await caches.delete(CACHE_NAME)
  },

  async usage(): Promise<AudioUsage> {
    const cache = await open()
    if (!cache) return { files: 0, bytes: 0 }
    let files = 0
    let bytes = 0
    for (const req of await cache.keys()) {
      files++
      const len = Number((await cache.match(req))?.headers.get('content-length'))
      bytes += len > 0 ? len : AVERAGE_FILE_BYTES
    }
    return { files, bytes }
  },
}

export const offlineAudioSupported = supported
