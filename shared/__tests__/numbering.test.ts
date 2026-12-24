import assert from 'node:assert/strict';
import test from 'node:test';
import { ContentError, createContentService } from '../content.ts';
import type { ContentStore } from '../content.ts';
import { CHAPTER_VERSE_COUNTS, STORAGE_KEYS, TOTAL_VERSES, gujaratiCacheKey, isValidVerseRef } from '../constants.ts';
import { audioPath, audioUrlFor, resolveAudioSource } from '../player.ts';
import { recitationUrl } from '../audio.ts';
import { fromSourceVerse, migrateOldVerse, renumberVerseMarker, sourceVerseCount, toSourceVerse } from '../numbering.ts';
import { NUMBERING_FLAG_KEY, migrateNumbering } from '../numberingMigration.ts';
import { createMemoryKV } from '../storage.ts';
import type { Verse } from '../types.ts';

test('Gita Press numbering: 700 shlokas and chapter 13 has 34', () => {
  assert.equal(TOTAL_VERSES, 700);
  assert.equal(CHAPTER_VERSE_COUNTS[12], 34);
  assert.equal(isValidVerseRef(13, 34), true);
  assert.equal(isValidVerseRef(13, 35), false);
  assert.equal(sourceVerseCount(13, 34), 35);
  assert.equal(sourceVerseCount(12, 20), 20);
});

test('source numbering translation is exact and reversible', () => {
  assert.equal(toSourceVerse(13, 1), 2); // Gita Press 13.1 "इदं शरीरं…" is source 13.2
  assert.equal(toSourceVerse(13, 34), 35);
  assert.equal(toSourceVerse(12, 5), 5);
  assert.equal(fromSourceVerse(13, 1), null); // Arjuna's unnumbered opening question
  assert.equal(fromSourceVerse(13, 2), 1);
  assert.equal(fromSourceVerse(13, 35), 34);
  for (let v = 1; v <= 34; v++) assert.equal(fromSourceVerse(13, toSourceVerse(13, v)), v);
  for (const c of [1, 2, 12, 14, 18]) assert.equal(toSourceVerse(c, 7), 7);
});

test('verse markers follow the new number', () => {
  assert.equal(renumberVerseMarker('यं मम ||१३-३||', 13, 3, 2), 'यं मम ||१३-२||');
  assert.equal(renumberVerseMarker('mama ||13-3||', 13, 3, 2), 'mama ||13-2||');
  assert.equal(renumberVerseMarker('x ||१३-३५||', 13, 35, 34), 'x ||१३-३४||');
  // only the verse's own marker, never another number that merely contains it
  assert.equal(renumberVerseMarker('see 13-35 and ||13-3||', 13, 3, 2), 'see 13-35 and ||13-2||');
  assert.equal(renumberVerseMarker('||१२-३||', 13, 3, 2), '||१२-३||');
});

test('audio: public recordings use source numbering, the built library uses the app numbering', () => {
  assert.equal(audioPath(13, 1, false), '13/2.mp3');
  assert.equal(audioPath(13, 34, false), '13/35.mp3');
  assert.equal(audioPath(13, 35, false), null); // not a verse in Gita Press numbering
  assert.equal(audioPath(13, 1, true), '13/001.mp3');
  assert.equal(audioPath(13, 34, true), '13/034.mp3');
  assert.equal(audioPath(12, 5, false), '12/5.mp3');
  assert.match(recitationUrl(13, 1)!, /\/13\/2\.mp3$/);
  assert.match(audioUrlFor(13, 1, resolveAudioSource('https://a.test/x'))!, /\/13\/001\.mp3$/);
});

function createStore(): ContentStore & { rows: Map<string, Verse> } {
  const rows = new Map<string, Verse>();
  return {
    rows,
    async init() {},
    async getVerse(c, v) {
      return rows.get(`${c}.${v}`) ?? null;
    },
    async putVerses(vs) {
      for (const v of vs) rows.set(`${v.chapter}.${v.verse}`, v);
    },
    async listVerseNumbers(c) {
      return [...rows.values()].filter((v) => v.chapter === c).map((v) => v.verse);
    },
    async countByChapter() {
      const out: Record<number, number> = {};
      for (const v of rows.values()) out[v.chapter] = (out[v.chapter] ?? 0) + 1;
      return out;
    },
    async deleteChapter() {},
    async clear() {},
    async getUsage() {
      return { verses: rows.size, bytes: 0 };
    },
    async forEachVerse(visit) {
      for (const v of rows.values()) visit(v);
    },
  } as unknown as ContentStore & { rows: Map<string, Verse> };
}

test('content service stores chapter 13 in Gita Press numbering and never shows the opening question as 13.1', async () => {
  const asked: string[] = [];
  const fetchFn = (async (url: string) => {
    const u = String(url);
    asked.push(u);
    const m = /\/slok\/(\d+)\/(\d+)$/.exec(u);
    if (!m) return new Response('x', { status: 404 });
    const [c, v] = [Number(m[1]), Number(m[2])];
    const body: Verse = { _id: `BG${c}.${v}`, chapter: c, verse: v, slok: `श्लोक ||${c}-${v}||`, transliteration: `s ||${c}-${v}||` };
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as unknown as typeof fetch;
  const svc = createContentService({ store: createStore(), kv: createMemoryKV(), fetchFn, sleep: async () => {}, baseUrl: 'https://x.test' });

  const first = await svc.getVerse(13, 1);
  assert.ok(asked.some((u) => u.endsWith('/slok/13/2')), 'Gita Press 13.1 is fetched from source verse 2');
  assert.ok(!asked.some((u) => u.endsWith('/slok/13/1')));
  assert.equal(first.verse, 1);
  assert.equal(first._id, 'BG13.1');
  assert.match(first.slok, /\|\|13-1\|\|/); // marker rewritten from 13-2
  assert.doesNotMatch(first.slok, /\|\|13-2\|\|/);

  const last = await svc.getVerse(13, 34);
  assert.ok(asked.some((u) => u.endsWith('/slok/13/35')));
  assert.equal(last.verse, 34);

  await assert.rejects(svc.getVerse(13, 35), (e: unknown) => e instanceof ContentError && e.code === 'invalid');

  const other = await svc.getVerse(12, 5); // other chapters are untouched
  assert.equal(other.verse, 5);
  assert.match(other.slok, /\|\|12-5\|\|/);
});

test('chapter list reports 34 verses for chapter 13 even though the API says 35', async () => {
  const chapters = CHAPTER_VERSE_COUNTS.map((n, i) => ({
    chapter_number: i + 1,
    verses_count: sourceVerseCount(i + 1, n),
    name: 'n',
    translation: 't',
    transliteration: 'tr',
    meaning: { en: 'e', hi: 'h' },
    summary: { en: 's', hi: 's' },
  }));
  const fetchFn = (async () => new Response(JSON.stringify(chapters), { status: 200 })) as unknown as typeof fetch;
  const svc = createContentService({ store: createStore(), kv: createMemoryKV(), fetchFn, sleep: async () => {}, baseUrl: 'https://x.test' });
  const got = await svc.getChapters();
  assert.equal(got[12].verses_count, 34);
  assert.equal(got.reduce((a, c) => a + c.verses_count, 0), 700);
});

test('Gujarati saved under the old numbering is not reused for chapter 13', () => {
  assert.equal(gujaratiCacheKey(12, 5), 'bg_gu_12_5');
  assert.equal(gujaratiCacheKey(13, 5), 'bg_gu_13_5_gp');
});

test('saved bookmarks, notes, progress and daily shloka move to the new chapter 13 numbers', async () => {
  const kv = createMemoryKV({
    [STORAGE_KEYS.bookmarks]: JSON.stringify({
      version: 1,
      items: [
        { chapter: 13, verse: 1, timestamp: 1, slok: 'अर्जुन उवाच' },
        { chapter: 13, verse: 2, timestamp: 2, slok: 'इदं शरीरं' },
        { chapter: 13, verse: 35, timestamp: 3, slok: 'क्षेत्र' },
        { chapter: 12, verse: 5, timestamp: 4 },
      ],
    }),
    [STORAGE_KEYS.notes]: JSON.stringify({ version: 1, items: [{ id: 'a', chapter: 13, verse: 10, text: 'n', createdAt: 1, updatedAt: 1 }] }),
    [STORAGE_KEYS.progress]: JSON.stringify({ version: 1, completed: { '13': [1, 2, 3, 35], '12': [4] }, last: { chapter: 13, verse: 3, at: 5 } }),
    [STORAGE_KEYS.dailyShloka]: JSON.stringify({ date: '2026-12-24', chapter: 13, verse: 3 }),
    bg_gu_13_7: 'old gujarati',
    bg_gu_12_7: 'keep',
  });
  assert.equal(await migrateNumbering(kv), true);
  const d = kv.dump();
  const bm = JSON.parse(d[STORAGE_KEYS.bookmarks]).items as Array<{ chapter: number; verse: number; slok?: string }>;
  assert.deepEqual(bm.filter((b) => b.chapter === 13).map((b) => [b.verse, b.slok]), [[1, 'इदं शरीरं'], [34, 'क्षेत्र']]); // opening-question bookmark folded into 13.1
  assert.equal(bm.find((b) => b.chapter === 12)?.verse, 5);
  assert.equal(JSON.parse(d[STORAGE_KEYS.notes]).items[0].verse, 9);
  const progress = JSON.parse(d[STORAGE_KEYS.progress]);
  assert.deepEqual(progress.completed['13'], [1, 2, 34]);
  assert.deepEqual(progress.completed['12'], [4]);
  assert.equal(progress.last.verse, 2);
  assert.equal(JSON.parse(d[STORAGE_KEYS.dailyShloka]).verse, 2);
  assert.equal(d.bg_gu_13_7, undefined);
  assert.equal(d.bg_gu_12_7, 'keep');
  assert.equal(d[NUMBERING_FLAG_KEY], '1');

  // runs once: a second start changes nothing
  const before = JSON.stringify(kv.dump());
  assert.equal(await migrateNumbering(kv), false);
  assert.equal(JSON.stringify(kv.dump()), before);
});

test('a fresh install has nothing to migrate and is still marked done', async () => {
  const kv = createMemoryKV();
  assert.equal(await migrateNumbering(kv), true);
  assert.equal(kv.dump()[NUMBERING_FLAG_KEY], '1');
  assert.equal(migrateOldVerse(13, 1), 1);
  assert.equal(migrateOldVerse(13, 2), 1);
  assert.equal(migrateOldVerse(2, 47), 47);
});

test('chapter 6 is titled आत्मसंयमयोगः and other titles are untouched', async () => {
  const { normalizeChapters } = await import('../content.ts');
  const base = Array.from({ length: 18 }, (_, i) => ({
    chapter_number: i + 1, verses_count: 1, name: `n${i + 1}`, translation: `t${i + 1}`, transliteration: `x${i + 1}`,
    meaning: { en: 'e', hi: 'h' }, summary: { en: 'e', hi: 'h' },
  })) as unknown as Parameters<typeof normalizeChapters>[0];
  const out = normalizeChapters(base);
  assert.equal(out[5].name, 'आत्मसंयमयोगः');
  assert.equal(out[5].translation, 'Atma Sanyama Yoga');
  assert.equal(out[4].name, 'n5');
  assert.equal(out[6].name, 'n7');
});
