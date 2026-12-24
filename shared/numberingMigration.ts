// One-time upgrade of data saved before the app used Gita Press numbering (chapter 13: 35 → 34 verses).
// Bookmarks, notes, reading progress and the stored daily shloka that point into chapter 13 are moved
// to the new verse numbers, so nothing silently ends up on the wrong shloka.

import type { KeyValueStore } from './storage.ts';
import { STORAGE_KEYS } from './constants.ts';
import { SOURCE_VERSE_OFFSET, migrateOldVerse } from './numbering.ts';

export const NUMBERING_FLAG_KEY = 'bg_numbering_v2';

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => !!v && typeof v === 'object' && !Array.isArray(v);
const moved = (chapter: unknown, verse: unknown): number | null =>
  typeof chapter === 'number' && typeof verse === 'number' && SOURCE_VERSE_OFFSET[chapter] ? migrateOldVerse(chapter, verse) : null;

/** Move saved verse references (anything shaped {chapter, verse}) in a list. */
function remapItems(items: unknown, opts: { dedupe?: boolean } = {}): unknown {
  if (!Array.isArray(items)) return items;
  const out: unknown[] = [];
  const seen = new Set<string>();
  // Entries already on a Gita Press verse (old verse 2 onwards) are kept ahead of the one folded in from the omitted opening verse.
  const ordered = opts.dedupe ? [...items].sort((a, b) => Number(isOmittedOpening(a)) - Number(isOmittedOpening(b))) : items;
  for (const item of ordered) {
    if (!isObj(item)) {
      out.push(item);
      continue;
    }
    const verse = moved(item.chapter, item.verse);
    if (verse === null) {
      out.push(item);
      continue;
    }
    const next: Json = { ...item, verse };
    if (isOmittedOpening(item)) delete next.slok; // that snapshot is the opening question, not the verse that now holds number 1
    const key = `${item.chapter}.${verse}`;
    if (opts.dedupe) {
      if (seen.has(key)) continue;
      seen.add(key);
    }
    out.push(next);
  }
  return out;
}

const isOmittedOpening = (item: unknown): boolean =>
  isObj(item) && typeof item.chapter === 'number' && typeof item.verse === 'number' && !!SOURCE_VERSE_OFFSET[item.chapter] && item.verse <= SOURCE_VERSE_OFFSET[item.chapter];

async function rewrite(kv: KeyValueStore, key: string, change: (data: unknown) => unknown): Promise<void> {
  const raw = await kv.getItem(key);
  if (!raw) return;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return;
  }
  await kv.setItem(key, JSON.stringify(change(data)));
}

/** Returns true when it changed anything. Safe to call on every start: it runs once per device. */
export async function migrateNumbering(kv: KeyValueStore): Promise<boolean> {
  if (await kv.getItem(NUMBERING_FLAG_KEY)) return false;

  await rewrite(kv, STORAGE_KEYS.bookmarks, (d) => (Array.isArray(d) ? remapItems(d, { dedupe: true }) : isObj(d) ? { ...d, items: remapItems(d.items, { dedupe: true }) } : d));
  await rewrite(kv, STORAGE_KEYS.notes, (d) => (Array.isArray(d) ? remapItems(d) : isObj(d) ? { ...d, items: remapItems(d.items) } : d));
  await rewrite(kv, STORAGE_KEYS.progress, (d) => {
    if (!isObj(d)) return d;
    const next: Json = { ...d };
    const completed = isObj(d.completed) ? d.completed : null;
    if (completed) {
      const fixed: Json = { ...completed };
      for (const ch of Object.keys(SOURCE_VERSE_OFFSET)) {
        const list = completed[ch];
        if (!Array.isArray(list)) continue;
        const verses = list.filter((v): v is number => typeof v === 'number').map((v) => migrateOldVerse(Number(ch), v));
        fixed[ch] = [...new Set(verses)].sort((a, b) => a - b);
      }
      next.completed = fixed;
    }
    if (isObj(d.last)) {
      const verse = moved(d.last.chapter, d.last.verse);
      if (verse !== null) next.last = { ...d.last, verse };
    }
    return next;
  });
  await rewrite(kv, STORAGE_KEYS.dailyShloka, (d) => {
    if (!isObj(d)) return d;
    const verse = moved(d.chapter, d.verse);
    return verse === null ? d : { ...d, verse };
  });

  // Machine-translated Gujarati saved for chapter 13 under the old numbering would sit on the wrong verses.
  try {
    const prefix = `${STORAGE_KEYS.gujaratiPrefix}13_`;
    for (const key of await kv.getAllKeys()) if (key.startsWith(prefix) && /^\d+$/.test(key.slice(prefix.length))) await kv.removeItem(key);
  } catch {
    /* stale entries are ignored anyway (see gujaratiCacheKey) */
  }

  await kv.setItem(NUMBERING_FLAG_KEY, '1');
  return true;
}
