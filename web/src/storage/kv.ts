import type { KeyValueStore } from '@shared/storage.ts'

/**
 * localStorage adapter for small data (settings, bookmarks, notes, progress, caches).
 * Falls back to an in-memory map when storage is blocked (private mode, quota).
 */
export function createLocalStorageKV(): KeyValueStore {
  const memory = new Map<string, string>()

  const storage = (() => {
    try {
      const probe = '__bg_probe__'
      window.localStorage.setItem(probe, '1')
      window.localStorage.removeItem(probe)
      return window.localStorage
    } catch {
      return null
    }
  })()

  return {
    async getItem(key) {
      if (!storage) return memory.get(key) ?? null
      try {
        return storage.getItem(key)
      } catch {
        return memory.get(key) ?? null
      }
    },
    async setItem(key, value) {
      if (!storage) {
        memory.set(key, value)
        return
      }
      try {
        storage.setItem(key, value)
      } catch (err) {
        memory.set(key, value)
        throw err
      }
    },
    async removeItem(key) {
      memory.delete(key)
      try {
        storage?.removeItem(key)
      } catch {
        /* ignore */
      }
    },
    async getAllKeys() {
      const keys = new Set(memory.keys())
      if (storage) {
        try {
          for (let i = 0; i < storage.length; i++) {
            const k = storage.key(i)
            if (k) keys.add(k)
          }
        } catch {
          /* ignore */
        }
      }
      return [...keys]
    },
  }
}
