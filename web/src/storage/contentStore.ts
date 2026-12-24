import type { ContentStore } from '@shared/content.ts'
import { CONTENT_VERSION } from '@shared/constants.ts'
import type { Verse } from '@shared/types.ts'

const DB_NAME = 'geeta-content'
const DB_VERSION = 1
const STORE = 'verses'

interface Row {
  id: string
  chapter: number
  verse: number
  version: number
  savedAt: number
  size: number
  data: Verse
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

/**
 * IndexedDB-backed verse store. One row per verse (so large downloads never sit in a
 * single localStorage entry), indexed by chapter for per-chapter counts and deletes.
 * If IndexedDB is unavailable the store degrades to an in-memory map (no offline
 * persistence) instead of breaking the app.
 */
export function createIndexedDbContentStore(): ContentStore {
  let dbPromise: Promise<IDBDatabase> | null = null
  const fallback = new Map<string, Row>()
  let useFallback = typeof indexedDB === 'undefined'

  function open(): Promise<IDBDatabase> {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION)
        req.onupgradeneeded = () => {
          const db = req.result
          if (!db.objectStoreNames.contains(STORE)) {
            const store = db.createObjectStore(STORE, { keyPath: 'id' })
            store.createIndex('chapter', 'chapter', { unique: false })
          }
        }
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
        req.onblocked = () => reject(new Error('IndexedDB upgrade blocked'))
      })
    }
    return dbPromise
  }

  async function rows(): Promise<Row[]> {
    if (useFallback) return [...fallback.values()]
    const db = await open()
    const tx = db.transaction(STORE, 'readonly')
    return request(tx.objectStore(STORE).getAll() as IDBRequest<Row[]>)
  }

  const guard = async <T>(run: () => Promise<T>, onFail: () => Promise<T>): Promise<T> => {
    if (useFallback) return onFail()
    try {
      return await run()
    } catch (err) {
      console.warn('[contentStore] IndexedDB failed, using in-memory fallback', err)
      useFallback = true
      return onFail()
    }
  }

  return {
    async init() {
      await guard(
        async () => {
          const db = await open()
          // Purge rows written by an older content version.
          const tx = db.transaction(STORE, 'readwrite')
          const store = tx.objectStore(STORE)
          const cursorReq = store.openCursor()
          await new Promise<void>((resolve, reject) => {
            cursorReq.onsuccess = () => {
              const cursor = cursorReq.result
              if (!cursor) return resolve()
              if ((cursor.value as Row).version !== CONTENT_VERSION) cursor.delete()
              cursor.continue()
            }
            cursorReq.onerror = () => reject(cursorReq.error)
          })
          await done(tx)
        },
        async () => undefined,
      )
    },

    getVerse(chapter, verse) {
      const id = `${chapter}.${verse}`
      return guard(
        async () => {
          const db = await open()
          const row = (await request(db.transaction(STORE, 'readonly').objectStore(STORE).get(id))) as Row | undefined
          return row && row.version === CONTENT_VERSION ? row.data : null
        },
        async () => {
          const row = fallback.get(id)
          return row ? row.data : null
        },
      )
    },

    putVerses(verses) {
      const make = (v: Verse): Row => ({
        id: `${v.chapter}.${v.verse}`,
        chapter: v.chapter,
        verse: v.verse,
        version: CONTENT_VERSION,
        savedAt: Date.now(),
        size: JSON.stringify(v).length,
        data: v,
      })
      return guard(
        async () => {
          const db = await open()
          const tx = db.transaction(STORE, 'readwrite')
          const store = tx.objectStore(STORE)
          for (const v of verses) store.put(make(v))
          await done(tx)
        },
        async () => {
          for (const v of verses) fallback.set(`${v.chapter}.${v.verse}`, make(v))
        },
      )
    },

    async countByChapter() {
      const out: Record<number, number> = {}
      for (const r of await guard(rows, async () => [...fallback.values()])) {
        if (r.version === CONTENT_VERSION) out[r.chapter] = (out[r.chapter] ?? 0) + 1
      }
      return out
    },

    async listVerseNumbers(chapter) {
      const all = await guard(rows, async () => [...fallback.values()])
      return all.filter((r) => r.chapter === chapter && r.version === CONTENT_VERSION).map((r) => r.verse)
    },

    deleteChapter(chapter) {
      return guard(
        async () => {
          const db = await open()
          const tx = db.transaction(STORE, 'readwrite')
          const index = tx.objectStore(STORE).index('chapter')
          const cursorReq = index.openCursor(IDBKeyRange.only(chapter))
          await new Promise<void>((resolve, reject) => {
            cursorReq.onsuccess = () => {
              const cursor = cursorReq.result
              if (!cursor) return resolve()
              cursor.delete()
              cursor.continue()
            }
            cursorReq.onerror = () => reject(cursorReq.error)
          })
          await done(tx)
        },
        async () => {
          for (const [k, r] of fallback) if (r.chapter === chapter) fallback.delete(k)
        },
      )
    },

    clearAll() {
      return guard(
        async () => {
          const db = await open()
          const tx = db.transaction(STORE, 'readwrite')
          tx.objectStore(STORE).clear()
          await done(tx)
        },
        async () => fallback.clear(),
      )
    },

    async getUsage() {
      const all = (await guard(rows, async () => [...fallback.values()])).filter((r) => r.version === CONTENT_VERSION)
      return { verses: all.length, bytes: all.reduce((sum, r) => sum + r.size, 0) }
    },

    async forEachVerse(visit) {
      const all = await guard(rows, async () => [...fallback.values()])
      for (const r of all) if (r.version === CONTENT_VERSION) visit(r.data)
    },
  }
}
