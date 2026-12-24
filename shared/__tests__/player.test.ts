import assert from 'node:assert/strict';
import test from 'node:test';
import { TOTAL_VERSES, CHAPTER_VERSE_COUNTS } from '../constants.ts';
import {
  DEFAULT_AUDIO_SOURCE,
  PUBLIC_AUDIO_SOURCE,
  actionAfterEnd,
  audioPath,
  audioUrlFor,
  consumeAutoplay,
  formatBytes,
  formatClock,
  neighbourVerse,
  normalizeRate,
  progressRatio,
  requestAutoplay,
  resolveAudioSource,
} from '../player.ts';
import { downloadChapterAudio } from '../audioCache.ts';
import type { AudioStore } from '../audioCache.ts';

test('audio paths: padded library layout and the plain public layout', () => {
  assert.equal(audioPath(2, 47, true), '02/047.mp3');
  assert.equal(audioPath(18, 78, true), '18/078.mp3');
  assert.equal(audioPath(1, 1, true), '01/001.mp3');
  assert.equal(audioPath(2, 47, false), '2/47.mp3');
  assert.equal(audioPath(2, 73, true), null); // chapter 2 has 72 verses
  assert.equal(audioPath(19, 1, true), null);
  assert.equal(audioPath(1, 0, true), null);
});

test('every verse has exactly one distinct URL and none outside the table', () => {
  const host = resolveAudioSource('https://cdn.example.com/geeta/');
  const urls = new Set<string>();
  CHAPTER_VERSE_COUNTS.forEach((n, c) => {
    for (let v = 1; v <= n; v++) urls.add(audioUrlFor(c + 1, v, host)!);
    assert.equal(audioUrlFor(c + 1, n + 1, host), null);
  });
  assert.equal(urls.size, TOTAL_VERSES);
  assert.equal(audioUrlFor(2, 47, host), 'https://cdn.example.com/geeta/02/047.mp3');
});

test('audio source: custom host is padded, anything else falls back to the hosted library', () => {
  assert.deepEqual(resolveAudioSource(undefined), DEFAULT_AUDIO_SOURCE);
  assert.deepEqual(resolveAudioSource(''), DEFAULT_AUDIO_SOURCE);
  assert.deepEqual(resolveAudioSource('not a url'), DEFAULT_AUDIO_SOURCE);
  assert.deepEqual(resolveAudioSource('javascript:alert(1)'), DEFAULT_AUDIO_SOURCE);
  assert.deepEqual(resolveAudioSource(' https://a.test/x/// '), { baseUrl: 'https://a.test/x', padded: true });
  assert.equal(audioUrlFor(1, 1), 'https://dhyey1908.github.io/gita-saarthi-audio/01/001.mp3');
  assert.equal(audioUrlFor(13, 1), 'https://dhyey1908.github.io/gita-saarthi-audio/13/001.mp3');
  assert.match(audioUrlFor(13, 1, PUBLIC_AUDIO_SOURCE)!, /\/13\/2\.mp3$/); // gita/gita counts Arjuna's question as 13.1
});

test('next and previous shloka, within and across chapters', () => {
  assert.deepEqual(neighbourVerse(2, 10, 1), { chapter: 2, verse: 11 });
  assert.deepEqual(neighbourVerse(2, 10, -1), { chapter: 2, verse: 9 });
  assert.deepEqual(neighbourVerse(1, 47, 1), { chapter: 2, verse: 1 });
  assert.deepEqual(neighbourVerse(2, 1, -1), { chapter: 1, verse: 47 });
  assert.equal(neighbourVerse(1, 1, -1), null);
  assert.equal(neighbourVerse(18, 78, 1), null);
  assert.equal(neighbourVerse(1, 47, 1, false), null);
  assert.equal(neighbourVerse(2, 73, 1), null);
});

test('after a recording ends: repeat, continue in the chapter, or stop', () => {
  assert.deepEqual(actionAfterEnd({ repeat: 'one', autoNext: true, chapter: 2, verse: 3 }), { type: 'repeat' });
  assert.deepEqual(actionAfterEnd({ repeat: 'off', autoNext: true, chapter: 2, verse: 3 }), { type: 'next', chapter: 2, verse: 4 });
  assert.deepEqual(actionAfterEnd({ repeat: 'off', autoNext: true, chapter: 2, verse: 72 }), { type: 'stop' }); // chapter ends
  assert.deepEqual(actionAfterEnd({ repeat: 'off', autoNext: false, chapter: 2, verse: 3 }), { type: 'stop' });
});

test('rates, clock and progress formatting', () => {
  assert.equal(normalizeRate(1.25), 1.25);
  assert.equal(normalizeRate(0.9), 1);
  assert.equal(normalizeRate(5), 1.5);
  assert.equal(normalizeRate('x'), 1);
  assert.equal(normalizeRate(NaN), 1);
  assert.equal(formatClock(75.9), '1:15');
  assert.equal(formatClock(9), '0:09');
  assert.equal(formatClock(null), '0:00');
  assert.equal(formatClock(-4), '0:00');
  assert.equal(progressRatio(5, 20), 0.25);
  assert.equal(progressRatio(30, 20), 1);
  assert.equal(progressRatio(5, 0), 0);
  assert.equal(formatBytes(150 * 1024), '150 KB');
  assert.equal(formatBytes(3.5 * 1024 * 1024), '3.5 MB');
});

test('autoplay request is consumed once, only for the verse it names, and expires', () => {
  requestAutoplay(2, 4, 1000);
  assert.equal(consumeAutoplay(2, 5, 1100), false); // wrong verse (and the request is spent)
  assert.equal(consumeAutoplay(2, 4, 1100), false);
  requestAutoplay(2, 4, 1000);
  assert.equal(consumeAutoplay(2, 4, 1100), true);
  assert.equal(consumeAutoplay(2, 4, 1200), false); // one-shot
  requestAutoplay(2, 4, 1000);
  assert.equal(consumeAutoplay(2, 4, 1000 + 60_000), false); // stale
});

function fakeStore(initial: number[] = [], failing: number[] = []): AudioStore & { saved: Set<number> } {
  const saved = new Set(initial);
  return {
    saved,
    has: async (_c, v) => saved.has(v),
    localUrl: async (_c, v) => (saved.has(v) ? `file:///${v}.mp3` : null),
    save: async (_c, v) => {
      if (failing.includes(v)) throw new Error('network');
      saved.add(v);
    },
    savedVerses: async () => [...saved],
    removeChapter: async () => saved.clear(),
    clear: async () => saved.clear(),
    usage: async () => ({ files: saved.size, bytes: saved.size * 100 }),
  };
}

test('chapter download saves every verse, skips saved ones and reports progress', async () => {
  const store = fakeStore([1, 2, 3]);
  const seen: number[] = [];
  const r = await downloadChapterAudio(6, store, DEFAULT_AUDIO_SOURCE, { onProgress: (p) => seen.push(p.done) });
  assert.equal(r.total, 47);
  assert.equal(r.saved, 47);
  assert.deepEqual(r.failed, []);
  assert.equal(store.saved.size, 47);
  assert.equal(seen[seen.length - 1], 47);
});

test('chapter download reports failed verses and can be cancelled', async () => {
  const store = fakeStore([], [5, 9]);
  const r = await downloadChapterAudio(6, store, DEFAULT_AUDIO_SOURCE);
  assert.deepEqual(r.failed, [5, 9]);
  assert.equal(r.saved, 45);

  const signal = { aborted: false };
  const store2 = fakeStore();
  const r2 = await downloadChapterAudio(2, store2, DEFAULT_AUDIO_SOURCE, {
    concurrency: 1,
    signal,
    onProgress: (p) => {
      if (p.done === 5) signal.aborted = true;
    },
  });
  assert.equal(r2.cancelled, true);
  assert.ok(store2.saved.size < 72);
});

test('credits name the audio source that is actually in use', async () => {
  const { attributionLines, AUDIO_CREDIT_LIBRARY, AUDIO_CREDIT_PUBLIC } = await import('../about.ts');
  assert.ok(attributionLines(false).includes(AUDIO_CREDIT_PUBLIC));
  assert.ok(!attributionLines(false).includes(AUDIO_CREDIT_LIBRARY));
  assert.ok(attributionLines(true).includes(AUDIO_CREDIT_LIBRARY));
  assert.match(AUDIO_CREDIT_LIBRARY, /Apache License 2\.0/);
  assert.equal(attributionLines(true).length, attributionLines(false).length);
});

test('saved audio from another library is cleared once, then kept', async () => {
  const { purgeStaleAudio, AUDIO_LIBRARY_KEY, AUDIO_LIBRARY_ID } = await import('../audioMigration.ts');
  const { createMemoryKV } = await import('../storage.ts');
  let cleared = 0;
  const store = { clear: async () => { cleared++; } } as unknown as Parameters<typeof purgeStaleAudio>[1];
  const kv = createMemoryKV();
  assert.equal(await purgeStaleAudio(kv, store), true);
  assert.equal(cleared, 1);
  assert.equal(await kv.getItem(AUDIO_LIBRARY_KEY), AUDIO_LIBRARY_ID);
  assert.equal(await purgeStaleAudio(kv, store), false);
  assert.equal(cleared, 1);
});
