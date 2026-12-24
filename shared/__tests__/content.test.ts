import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryKV } from '../storage.ts';
import { createGujaratiService, isUsableGujarati } from '../gujarati.ts';
import { ContentError, chapterStatus, createContentService, createDownloadManager, validateChapters } from '../content.ts';
import type { ContentStore } from '../content.ts';
import { CHAPTER_VERSE_COUNTS, gujaratiCacheKey } from '../constants.ts';
import { sourceVerseCount } from '../numbering.ts';
import { utf8Length } from '../text.ts';
import { CARD_TEMPLATES, buildShareText, composeCardContent, fitFontSize, limitCardTranslation } from '../share.ts';
import { extractEntries, getCommentaryGroups, primaryTranslation } from '../verseContent.ts';
import type { Chapter, Verse } from '../types.ts';

const GU = 'તમારો અધિકાર ફક્ત કર્મ કરવામાં જ છે, તેના ફળમાં નહીં.';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

const noSleep = async () => {};

test('isUsableGujarati rejects API error messages and non-Gujarati text', () => {
  assert.equal(isUsableGujarati(GU), true);
  assert.equal(isUsableGujarati('MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS FOR TODAY'), false);
  assert.equal(isUsableGujarati('QUERY LENGTH LIMIT EXCEEDED. MAX ALLOWED QUERY : 500 CHARS'), false);
  assert.equal(isUsableGujarati('कर्म करो'), false);
  assert.equal(isUsableGujarati(''), false);
});

test('gujarati: caches success, reuses old cache, drops bad cache, never caches failures', async () => {
  const kv = createMemoryKV({
    [gujaratiCacheKey(1, 1)]: GU, // valid legacy entry
    [gujaratiCacheKey(1, 2)]: 'QUERY LENGTH LIMIT EXCEEDED. MAX ALLOWED QUERY : 500 CHARS', // bad legacy entry
  });
  let calls = 0;
  const fetchFn = (async (url: string) => {
    calls++;
    assert.match(String(url), /langpair=hi%7Cgu/);
    return jsonResponse({ responseStatus: 200, responseData: { translatedText: GU } });
  }) as unknown as typeof fetch;
  const svc = createGujaratiService({ kv, fetchFn, sleep: noSleep });

  const legacy = await svc.translate(1, 1, 'हिंदी');
  assert.deepEqual(legacy, { ok: true, text: GU, fromCache: true });
  assert.equal(calls, 0);

  const fresh = await svc.translate(1, 2, 'हिंदी पाठ');
  assert.equal(fresh.ok, true);
  assert.equal(calls, 1);
  assert.equal(await kv.getItem(gujaratiCacheKey(1, 2)), GU);

  const loaded = await svc.loadAllCached();
  assert.equal(loaded.length, 2);
});

test('gujarati: splits long Hindi text into byte-limited requests', async () => {
  const kv = createMemoryKV();
  const sizes: number[] = [];
  const fetchFn = (async (url: string) => {
    const q = decodeURIComponent(new URL(String(url)).searchParams.get('q') ?? '');
    sizes.push(utf8Length(q));
    return jsonResponse({ responseStatus: 200, responseData: { translatedText: GU } });
  }) as unknown as typeof fetch;
  const svc = createGujaratiService({ kv, fetchFn, sleep: noSleep });
  const long = 'यह एक लंबा वाक्य है जो कई बार दोहराया गया है। '.repeat(30);
  const res = await svc.translate(2, 2, long);
  assert.equal(res.ok, true);
  assert.ok(sizes.length > 1);
  assert.ok(sizes.every((s) => s <= 500), `max chunk ${Math.max(...sizes)} bytes`);
});

test('gujarati: deduplicates concurrent requests', async () => {
  const kv = createMemoryKV();
  let calls = 0;
  const fetchFn = (async () => {
    calls++;
    await new Promise((r) => setTimeout(r, 10));
    return jsonResponse({ responseStatus: 200, responseData: { translatedText: GU } });
  }) as unknown as typeof fetch;
  const svc = createGujaratiService({ kv, fetchFn, sleep: noSleep });
  const [a, b, c] = await Promise.all([svc.translate(3, 3, 'क'), svc.translate(3, 3, 'क'), svc.translate(3, 3, 'क')]);
  assert.equal(calls, 1);
  assert.ok(a.ok && b.ok && c.ok);
});

test('gujarati: quota warning is a rate-limit failure, not cached, and triggers cooldown', async () => {
  const kv = createMemoryKV();
  let calls = 0;
  let t = 1_000_000;
  const fetchFn = (async () => {
    calls++;
    return jsonResponse({ responseStatus: 200, responseData: { translatedText: 'MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS FOR TODAY.' } });
  }) as unknown as typeof fetch;
  const svc = createGujaratiService({ kv, fetchFn, sleep: noSleep, now: () => t, rateLimitCooldownMs: 60_000 });
  const r1 = await svc.translate(4, 4, 'क');
  assert.equal(r1.ok, false);
  assert.equal(!r1.ok && r1.reason, 'rate_limit');
  assert.equal(await kv.getItem(gujaratiCacheKey(4, 4)), null);
  const r2 = await svc.translate(4, 5, 'क'); // blocked without a request
  assert.equal(!r2.ok && r2.reason, 'rate_limit');
  assert.equal(calls, 1);
  t += 61_000;
  await svc.translate(4, 5, 'क');
  assert.equal(calls, 2);
});

test('gujarati: retries transient failures then reports network error without caching', async () => {
  const kv = createMemoryKV();
  let calls = 0;
  const failing = (async () => {
    calls++;
    throw new TypeError('network down');
  }) as unknown as typeof fetch;
  const svc = createGujaratiService({ kv, fetchFn: failing, sleep: noSleep, maxRetries: 2 });
  const res = await svc.translate(5, 5, 'क');
  assert.equal(calls, 3);
  assert.equal(!res.ok && res.reason, 'network');
  assert.equal(await kv.getItem(gujaratiCacheKey(5, 5)), null);

  let n = 0;
  const flaky = (async () => {
    n++;
    if (n < 2) return new Response('err', { status: 503 });
    return jsonResponse({ responseStatus: 200, responseData: { translatedText: GU } });
  }) as unknown as typeof fetch;
  const ok = await createGujaratiService({ kv, fetchFn: flaky, sleep: noSleep }).translate(5, 6, 'क');
  assert.equal(ok.ok, true);
  assert.equal(n, 2);
});

// ---------------------------------------------------------------------------

function createMemoryContentStore(): ContentStore & { rows: Map<string, Verse> } {
  const rows = new Map<string, Verse>();
  return {
    rows,
    async init() {},
    async getVerse(c, v) {
      return rows.get(`${c}.${v}`) ?? null;
    },
    async putVerses(verses) {
      for (const v of verses) rows.set(`${v.chapter}.${v.verse}`, v);
    },
    async countByChapter() {
      const out: Record<number, number> = {};
      for (const v of rows.values()) out[v.chapter] = (out[v.chapter] ?? 0) + 1;
      return out;
    },
    async listVerseNumbers(c) {
      return [...rows.values()].filter((v) => v.chapter === c).map((v) => v.verse);
    },
    async deleteChapter(c) {
      for (const k of [...rows.keys()]) if (k.startsWith(`${c}.`)) rows.delete(k);
    },
    async clearAll() {
      rows.clear();
    },
    async getUsage() {
      return { verses: rows.size, bytes: JSON.stringify([...rows.values()]).length };
    },
    async forEachVerse(visit) {
      for (const v of rows.values()) visit(v);
    },
  };
}

function verseFor(c: number, v: number): Verse {
  return { _id: `BG${c}.${v}`, chapter: c, verse: v, slok: `श्लोक ${c}.${v}`, transliteration: `sloka ${c}.${v}`, siva: { author: 'Swami Sivananda', et: `${c}.${v} text` } };
}

function chaptersPayload(): Chapter[] {
  return CHAPTER_VERSE_COUNTS.map((n, i) => ({
    chapter_number: i + 1,
    verses_count: sourceVerseCount(i + 1, n), // the API counts chapter 13 as 35
    name: `n${i}`,
    translation: 't',
    transliteration: 'tr',
    meaning: { en: 'e', hi: 'h' },
    summary: { en: 's', hi: 's' },
  }));
}

test('content service: cache-first verses, chapters cached, validation, offline error', async () => {
  const store = createMemoryContentStore();
  const kv = createMemoryKV();
  let verseCalls = 0;
  let chapterCalls = 0;
  let online = true;
  const fetchFn = (async (url: string) => {
    if (!online) throw new TypeError('offline');
    const u = String(url);
    if (u.endsWith('/chapters')) {
      chapterCalls++;
      return jsonResponse(chaptersPayload());
    }
    const m = /\/slok\/(\d+)\/(\d+)$/.exec(u);
    if (m) {
      verseCalls++;
      return jsonResponse(verseFor(Number(m[1]), Number(m[2])));
    }
    return new Response('nope', { status: 404 });
  }) as unknown as typeof fetch;
  const stored: Verse[] = [];
  const svc = createContentService({ store, kv, fetchFn, sleep: noSleep, baseUrl: 'https://x.test', onVerseStored: (v) => stored.push(v) });

  const [a, b] = await Promise.all([svc.getVerse(2, 47), svc.getVerse(2, 47)]);
  assert.equal(a.verse, 47);
  assert.equal(b.verse, 47);
  assert.equal(verseCalls, 1); // deduplicated
  assert.equal(stored.length, 1);

  online = false;
  assert.equal((await svc.getVerse(2, 47)).verse, 47); // served from store while offline
  await assert.rejects(svc.getVerse(2, 48), (e: unknown) => e instanceof ContentError && e.code === 'offline');
  online = true;

  const chapters = await svc.getChapters();
  assert.equal(chapters.length, 18);
  await svc.getChapters();
  assert.equal(chapterCalls, 1);
  online = false;
  const svc2 = createContentService({ store, kv, fetchFn, sleep: noSleep, baseUrl: 'https://x.test' });
  assert.equal((await svc2.getChapters()).length, 18); // from persisted cache while offline

  assert.equal(validateChapters([]), null);
  assert.equal(validateChapters(chaptersPayload().slice(1)), null);
  await assert.rejects(svc.fetchAndStore(2, 99), (e: unknown) => e instanceof ContentError && e.code === 'invalid');
});

test('download manager: resumes, avoids duplicates, reports progress, cancel, delete', async () => {
  const store = createMemoryContentStore();
  const kv = createMemoryKV();
  const fetched: string[] = [];
  let failOnce = new Set<string>(['12.5']);
  const fetchFn = (async (url: string) => {
    const m = /\/slok\/(\d+)\/(\d+)$/.exec(String(url));
    if (!m) return new Response('x', { status: 404 });
    const key = `${m[1]}.${m[2]}`;
    if (failOnce.has(key)) {
      failOnce.delete(key);
      return new Response('bad gateway', { status: 502 });
    }
    fetched.push(key);
    return jsonResponse(verseFor(Number(m[1]), Number(m[2])));
  }) as unknown as typeof fetch;
  const content = createContentService({ store, kv, fetchFn, sleep: noSleep, baseUrl: 'https://x.test' });
  const mgr = createDownloadManager(content);

  await store.putVerses([verseFor(12, 1), verseFor(12, 2)]); // already read verses count as available
  await mgr.refresh();
  assert.equal(mgr.getState().available[12], 2);

  const p1 = mgr.downloadChapter(12);
  const p2 = mgr.downloadChapter(12); // joins the running download
  assert.equal(mgr.getState().running, true);
  await Promise.all([p1, p2]);
  assert.equal(fetched.filter((k) => k.startsWith('12.')).length, 18); // 20 verses - 2 pre-stored, no duplicates
  assert.equal(mgr.getState().available[12], 20);
  assert.equal(mgr.getState().error, null);
  assert.equal(chapterStatus(20, 20), 'complete');
  assert.equal(chapterStatus(2, 20), 'partial');
  assert.equal(chapterStatus(0, 20), 'none');

  await mgr.deleteChapter(12);
  assert.equal(mgr.getState().available[12] ?? 0, 0);

  // interrupted download (cancel) then resume fetches only what is missing
  fetched.length = 0;
  failOnce = new Set();
  const run = mgr.downloadChapter(13);
  mgr.cancel();
  await run;
  const partial = mgr.getState().available[13] ?? 0;
  assert.ok(partial < 34, `cancel should stop early (had ${partial})`);
  fetched.length = 0;
  await mgr.downloadChapter(13);
  assert.equal(mgr.getState().available[13], 34); // Gita Press numbering: chapter 13 has 34 verses
  assert.equal(fetched.length, 34 - partial);

  const usage = await store.getUsage();
  assert.ok(usage.verses >= 34);
  await mgr.clearAll();
  assert.equal(mgr.getState().usage.verses, 0);
});

test('verse content: classifies translations vs commentaries correctly', () => {
  const verse: Verse = {
    _id: 'BG2.47', chapter: 2, verse: 47, slok: 's', transliteration: 't',
    rams: { author: 'Swami Ramsukhdas', ht: '।।2.47।। हिंदी अनुवाद', hc: '2.47।। व्याख्या-- लंबी' },
    siva: { author: 'Swami Sivananda', et: '2.47 English translation', ec: '2.47 words and commentary' },
    sankar: { author: 'Sri Shankaracharya', ht: 'हिंदी भाष्य', sc: '।।2.47।। संस्कृत भाष्य', et: '2.47 English rendering of bhashya' },
    madhav: { author: 'Sri Madhavacharya', sc: 'संस्कृत' },
    empty: undefined,
  } as unknown as Verse;
  const entries = extractEntries(verse);
  const byId = Object.fromEntries(entries.map((e) => [e.id, e]));
  assert.equal(byId['rams:ht'].kind, 'translation');
  assert.equal(byId['rams:ht'].text, 'हिंदी अनुवाद'); // marker stripped
  assert.equal(byId['rams:hc'].kind, 'commentary');
  // Only Hindi (Ramsukhdas) and the English translation (Sivananda's verse text) are used; everything else is ignored.
  assert.deepEqual([...new Set(entries.map((e) => e.authorKey))].sort(), ['rams', 'siva']);
  assert.equal(byId['siva:et'].kind, 'translation');
  assert.equal(byId['siva:ec'], undefined); // his commentary is not shown
  assert.equal(byId['sankar:ht'], undefined);
  assert.equal(byId['madhav:sc'], undefined);
  assert.equal(primaryTranslation(verse, 'hi')?.authorKey, 'rams');
  assert.equal(primaryTranslation(verse, 'en')?.authorKey, 'siva');
  const groups = getCommentaryGroups(verse);
  assert.deepEqual(groups.map((g) => g.authorKey), ['rams']);
  assert.deepEqual(groups[0].languages, ['hi']);
});

test('share: composes content, plain text fallback, limits long text, fits fonts', () => {
  const verse = verseFor(2, 47);
  verse.rams = { author: 'Swami Ramsukhdas', ht: 'हिंदी' };
  const hi = composeCardContent(verse, 'hi', null);
  assert.equal(hi.translation, 'हिंदी');
  assert.equal(hi.translationLabel, 'Hindi'); // no author names on cards
  const en = composeCardContent(verse, 'en', null);
  assert.equal(en.translation, 'text');
  assert.equal(en.translationLabel, 'English');
  const gu = composeCardContent(verse, 'gu', GU);
  assert.equal(gu.note, 'Machine-translated from Hindi');
  const text = buildShareText(gu);
  assert.match(text, /Bhagavad Gita 2.47/);
  assert.match(text, /Machine-translated/);
  assert.ok(limitCardTranslation('a'.repeat(900), 'square').length <= 300);
  assert.equal(limitCardTranslation('short', 'portrait'), 'short');
  const big = fitFontSize({ text: 'क'.repeat(40), boxWidth: 900, boxHeight: 400, maxSize: 80, minSize: 24 });
  const small = fitFontSize({ text: 'क'.repeat(400), boxWidth: 900, boxHeight: 400, maxSize: 80, minSize: 24 });
  assert.ok(big > small);
  assert.ok(small >= 24);
  assert.equal(Object.keys(CARD_TEMPLATES).length, 4);
});
