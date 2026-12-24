import * as SQLite from 'expo-sqlite';
import type { ContentStore } from '@shared/content.ts';
import { CONTENT_VERSION } from '@shared/constants.ts';
import type { Verse } from '@shared/types.ts';

const DB_NAME = 'geeta-content.db';
const PAGE_SIZE = 60;

interface Row {
  id: string;
  chapter: number;
  verse: number;
  data: string;
}

/**
 * SQLite-backed verse store. One row per verse, indexed by chapter for per-chapter
 * counts and deletes. If SQLite cannot be opened the store degrades to an in-memory
 * map (no offline persistence) instead of breaking the app.
 */
export function createSqliteContentStore(): ContentStore {
  let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;
  const fallback = new Map<string, Verse>();
  let useFallback = false;

  function open(): Promise<SQLite.SQLiteDatabase> {
    if (!dbPromise) {
      dbPromise = (async () => {
        const db = await SQLite.openDatabaseAsync(DB_NAME);
        await db.execAsync(`
          PRAGMA journal_mode = WAL;
          CREATE TABLE IF NOT EXISTS verses (
            id TEXT PRIMARY KEY NOT NULL,
            chapter INTEGER NOT NULL,
            verse INTEGER NOT NULL,
            version INTEGER NOT NULL,
            saved_at INTEGER NOT NULL,
            size INTEGER NOT NULL,
            data TEXT NOT NULL
          );
          CREATE INDEX IF NOT EXISTS idx_verses_chapter ON verses(chapter);
        `);
        return db;
      })();
      dbPromise.catch(() => {
        dbPromise = null;
      });
    }
    return dbPromise;
  }

  const guard = async <T>(run: (db: SQLite.SQLiteDatabase) => Promise<T>, onFail: () => T | Promise<T>): Promise<T> => {
    if (useFallback) return onFail();
    try {
      return await run(await open());
    } catch (err) {
      console.warn('[contentStore] SQLite failed, using in-memory fallback', err);
      useFallback = true;
      return onFail();
    }
  };

  const parse = (row: Row | null): Verse | null => {
    if (!row) return null;
    try {
      return JSON.parse(row.data) as Verse;
    } catch {
      return null; // a corrupted row is treated as missing and re-fetched
    }
  };

  return {
    async init() {
      await guard(
        async (db) => {
          // Purge rows written by an older content version.
          await db.runAsync('DELETE FROM verses WHERE version <> ?', CONTENT_VERSION);
        },
        () => undefined,
      );
    },

    getVerse(chapter, verse) {
      const id = `${chapter}.${verse}`;
      return guard(
        async (db) => parse(await db.getFirstAsync<Row>('SELECT id, chapter, verse, data FROM verses WHERE id = ? AND version = ?', id, CONTENT_VERSION)),
        () => fallback.get(id) ?? null,
      );
    },

    putVerses(verses) {
      return guard(
        async (db) => {
          const now = Date.now();
          await db.withTransactionAsync(async () => {
            for (const v of verses) {
              const data = JSON.stringify(v);
              await db.runAsync(
                'INSERT OR REPLACE INTO verses (id, chapter, verse, version, saved_at, size, data) VALUES (?, ?, ?, ?, ?, ?, ?)',
                `${v.chapter}.${v.verse}`,
                v.chapter,
                v.verse,
                CONTENT_VERSION,
                now,
                data.length,
                data,
              );
            }
          });
        },
        () => {
          for (const v of verses) fallback.set(`${v.chapter}.${v.verse}`, v);
        },
      );
    },

    async countByChapter() {
      const out: Record<number, number> = {};
      const rows = await guard(
        (db) => db.getAllAsync<{ chapter: number; n: number }>('SELECT chapter, COUNT(*) AS n FROM verses WHERE version = ? GROUP BY chapter', CONTENT_VERSION),
        () => {
          const counts = new Map<number, number>();
          for (const v of fallback.values()) counts.set(v.chapter, (counts.get(v.chapter) ?? 0) + 1);
          return [...counts].map(([chapter, n]) => ({ chapter, n }));
        },
      );
      for (const r of rows) out[r.chapter] = r.n;
      return out;
    },

    async listVerseNumbers(chapter) {
      const rows = await guard(
        (db) => db.getAllAsync<{ verse: number }>('SELECT verse FROM verses WHERE chapter = ? AND version = ?', chapter, CONTENT_VERSION),
        () => [...fallback.values()].filter((v) => v.chapter === chapter).map((v) => ({ verse: v.verse })),
      );
      return rows.map((r) => r.verse);
    },

    deleteChapter(chapter) {
      return guard(
        async (db) => {
          await db.runAsync('DELETE FROM verses WHERE chapter = ?', chapter);
        },
        () => {
          for (const [k, v] of fallback) if (v.chapter === chapter) fallback.delete(k);
        },
      );
    },

    clearAll() {
      return guard(
        async (db) => {
          await db.runAsync('DELETE FROM verses');
        },
        () => fallback.clear(),
      );
    },

    getUsage() {
      return guard(
        async (db) => {
          const row = await db.getFirstAsync<{ n: number; bytes: number | null }>(
            'SELECT COUNT(*) AS n, SUM(size) AS bytes FROM verses WHERE version = ?',
            CONTENT_VERSION,
          );
          return { verses: row?.n ?? 0, bytes: row?.bytes ?? 0 };
        },
        () => ({ verses: fallback.size, bytes: [...fallback.values()].reduce((sum, v) => sum + JSON.stringify(v).length, 0) }),
      );
    },

    async forEachVerse(visit) {
      if (useFallback) {
        for (const v of fallback.values()) visit(v);
        return;
      }
      await guard(
        async (db) => {
          // Page through the table so memory stays flat while the search index is built.
          for (let offset = 0; ; offset += PAGE_SIZE) {
            const rows = await db.getAllAsync<Row>(
              'SELECT id, chapter, verse, data FROM verses WHERE version = ? ORDER BY chapter, verse LIMIT ? OFFSET ?',
              CONTENT_VERSION,
              PAGE_SIZE,
              offset,
            );
            for (const row of rows) {
              const verse = parse(row);
              if (verse) visit(verse);
            }
            if (rows.length < PAGE_SIZE) break;
          }
        },
        () => {
          for (const v of fallback.values()) visit(v);
        },
      );
    },
  };
}
