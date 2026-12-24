import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryKV } from '../storage.ts';
import { addBookmark, createBookmarksStore, filterBookmarks, isBookmarked, migrateBookmarks, removeBookmark, sortBookmarks, toggleBookmark } from '../bookmarks.ts';
import { addNote, createNotesStore, deleteNote, filterNotes, migrateNotes, notesForVerse, updateNote } from '../notes.ts';
import { chapterProgress, continueTarget, createProgressStore, currentStreak, markRead, migrateProgress, overallProgress, setLastRead, unmarkRead } from '../progress.ts';
import { DEFAULT_SETTINGS, createSettingsStore, migrateSettings, orderedTranslationLanguages, patchSettings } from '../settings.ts';
import { localDateKey, loadDailyShloka, pickDailyVerse, resolveDailyShloka, indexToVerse, verseToIndex } from '../daily.ts';
import { CHAPTER_VERSE_COUNTS, STORAGE_KEYS, TOTAL_VERSES } from '../constants.ts';
import { THEMES, contrastRatio, resolveThemeName } from '../theme.ts';
import { TOPICS } from '../topics.ts';
import { clampTime, formatReminderTime, parseTimeInput, shouldFireWebReminder } from '../reminders.ts';
import type { ProgressState } from '../types.ts';

test('dataset constants are consistent', () => {
  assert.equal(CHAPTER_VERSE_COUNTS.length, 18);
  assert.equal(TOTAL_VERSES, 700); // Gita Press numbering
  assert.equal(CHAPTER_VERSE_COUNTS[12], 34);
});

test('bookmarks: no duplicates, toggle, sort and filter', () => {
  let s = migrateBookmarks(null);
  s = addBookmark(s, { chapter: 2, verse: 47, slok: 'कर्मण्ये' }, 100);
  s = addBookmark(s, { chapter: 2, verse: 47 }, 200); // duplicate ignored
  s = addBookmark(s, { chapter: 1, verse: 1 }, 300);
  s = addBookmark(s, { chapter: 99, verse: 1 }, 400); // invalid ignored
  assert.equal(s.items.length, 2);
  assert.ok(isBookmarked(s, 2, 47));
  assert.deepEqual(sortBookmarks(s.items, 'newest').map((b) => b.verse), [1, 47]);
  assert.deepEqual(sortBookmarks(s.items, 'oldest').map((b) => b.verse), [47, 1]);
  assert.deepEqual(sortBookmarks(s.items, 'chapter').map((b) => b.chapter), [1, 2]);
  assert.equal(filterBookmarks(s.items, '2.47').length, 1);
  assert.equal(filterBookmarks(s.items, 'कर्मण्ये').length, 1);
  assert.equal(toggleBookmark(s, { chapter: 2, verse: 47 }).items.length, 1);
  assert.equal(removeBookmark(s, 1, 1).items.length, 1);
  // migrating a legacy flat array with duplicates dedupes
  const legacy = migrateBookmarks([{ chapter: 3, verse: 1, timestamp: 5 }, { chapter: 3, verse: 1, timestamp: 6 }, { bad: true }]);
  assert.equal(legacy.items.length, 1);
});

test('notes: add, edit, delete, timestamps, search', () => {
  let s = migrateNotes(null);
  s = addNote(s, { chapter: 2, verse: 47, text: '  Focus on effort  ' }, 1000);
  s = addNote(s, { chapter: 2, verse: 47, text: '   ' }, 1100); // empty ignored
  assert.equal(s.items.length, 1);
  const id = s.items[0].id;
  assert.equal(s.items[0].text, 'Focus on effort');
  assert.equal(s.items[0].createdAt, 1000);
  s = updateNote(s, id, 'Focus on effort, not results', 2000);
  assert.equal(s.items[0].createdAt, 1000);
  assert.equal(s.items[0].updatedAt, 2000);
  assert.equal(notesForVerse(s, 2, 47).length, 1);
  assert.equal(filterNotes(s.items, 'results').length, 1);
  assert.equal(filterNotes(s.items, 'nothing').length, 0);
  s = deleteNote(s, id);
  assert.equal(s.items.length, 0);
});

test('progress: no double counting, accurate totals, continue target', () => {
  let p: ProgressState = migrateProgress(null);
  for (let i = 0; i < 3; i++) p = markRead(p, 2, 47);
  p = markRead(p, 2, 1);
  p = markRead(p, 2, 999); // invalid
  assert.equal(chapterProgress(p, 2).read, 2);
  assert.equal(chapterProgress(p, 2).total, 72);
  assert.equal(overallProgress(p).read, 2);
  assert.equal(overallProgress(p).total, 700);
  assert.equal(overallProgress(p).completedChapters, 0);

  // complete chapter 12 (20 verses)
  for (let v = 1; v <= 20; v++) p = markRead(p, 12, v);
  assert.equal(chapterProgress(p, 12).complete, true);
  assert.equal(overallProgress(p).completedChapters, 1);
  assert.equal(overallProgress(p).read, 22);

  p = unmarkRead(p, 2, 47);
  assert.equal(chapterProgress(p, 2).read, 1);

  p = setLastRead(p, 2, 1, 5);
  // last verse is already read -> continue with the next one
  assert.deepEqual(continueTarget(p), { chapter: 2, verse: 2, atEnd: false });
  p = setLastRead(p, 2, 10, 6);
  assert.deepEqual(continueTarget(p), { chapter: 2, verse: 10, atEnd: false });
  assert.equal(continueTarget(migrateProgress(null)), null);

  // legacy map shape and corrupted data are tolerated
  const legacy = migrateProgress({ 1: [1, 2, 2, 3, 500], 2: 'nope' });
  assert.deepEqual(legacy.completed['1'], [1, 2, 3]);
});

test('settings: validation, defaults and invariants', () => {
  assert.deepEqual(migrateSettings(null), DEFAULT_SETTINGS);
  const s = migrateSettings({ theme: 'neon', sanskritFontSize: 'xl', preferredLanguage: 'gu', commentaryAuthor: 'nobody', notifications: { enabled: true, hour: 99, minute: 30 } });
  assert.equal(s.theme, 'dark');
  assert.equal(s.sanskritFontSize, 'xl');
  assert.equal(s.preferredLanguage, 'gu');
  assert.equal(s.commentaryAuthor, DEFAULT_SETTINGS.commentaryAuthor);
  assert.deepEqual(s.notifications, { enabled: true, hour: 8, minute: 30 });
  // can never hide every translation
  const none = patchSettings(DEFAULT_SETTINGS, { visibleTranslations: { hi: false, gu: false, en: false } });
  assert.equal(none.visibleTranslations.hi, true);
  const order = orderedTranslationLanguages(patchSettings(DEFAULT_SETTINGS, { preferredLanguage: 'en', visibleTranslations: { hi: true, gu: false, en: true } }));
  assert.deepEqual(order, ['en', 'hi']);
});

test('persisted stores survive a restart and tolerate corrupted data', async () => {
  const kv = createMemoryKV();
  const bookmarks = createBookmarksStore(kv);
  await bookmarks.hydrate();
  bookmarks.set((s) => addBookmark(s, { chapter: 5, verse: 10 }, 1));
  const settings = createSettingsStore(kv);
  await settings.hydrate();
  settings.set((s) => patchSettings(s, { theme: 'sepia' }));
  const progress = createProgressStore(kv);
  await progress.hydrate();
  progress.set((s) => markRead(s, 1, 1));
  const notes = createNotesStore(kv);
  await notes.hydrate();
  notes.set((s) => addNote(s, { chapter: 1, verse: 2, text: 'hi' }));
  await Promise.all([bookmarks.flush(), settings.flush(), progress.flush(), notes.flush()]);

  const b2 = createBookmarksStore(kv);
  const s2 = createSettingsStore(kv);
  const p2 = createProgressStore(kv);
  const n2 = createNotesStore(kv);
  await Promise.all([b2.hydrate(), s2.hydrate(), p2.hydrate(), n2.hydrate()]);
  assert.equal(b2.get().items.length, 1);
  assert.equal(s2.get().theme, 'sepia');
  assert.equal(p2.get().completed['1'][0], 1);
  assert.equal(n2.get().items[0].text, 'hi');

  await kv.setItem(STORAGE_KEYS.settings, '{not json');
  const s3 = createSettingsStore(kv);
  await s3.hydrate();
  assert.deepEqual(s3.get(), DEFAULT_SETTINGS);
});

test('daily shloka: stable within a day, changes with the date, persisted', async () => {
  const d1 = pickDailyVerse('2026-12-01');
  assert.deepEqual(pickDailyVerse('2026-12-01'), d1);
  const seen = new Set<string>();
  for (let day = 1; day <= 60; day++) {
    const key = `2027-01-${String(day).padStart(2, '0')}`;
    const v = pickDailyVerse(key);
    assert.ok(v.chapter >= 1 && v.chapter <= 18 && v.verse >= 1 && v.verse <= CHAPTER_VERSE_COUNTS[v.chapter - 1]);
    seen.add(`${v.chapter}.${v.verse}`);
  }
  assert.ok(seen.size > 40, 'daily picks should vary');

  const first = resolveDailyShloka(null, '2026-12-01');
  assert.equal(first.changed, true);
  const same = resolveDailyShloka(first.shloka, '2026-12-01');
  assert.equal(same.changed, false);
  const next = resolveDailyShloka(first.shloka, '2026-12-02');
  assert.equal(next.changed, true);
  assert.notDeepEqual([next.shloka.chapter, next.shloka.verse], [first.shloka.chapter, first.shloka.verse]);

  const kv = createMemoryKV();
  const a = await loadDailyShloka(kv, '2026-12-01');
  const b = await loadDailyShloka(kv, '2026-12-01');
  assert.deepEqual(a, b);
  assert.ok(kv.dump()[STORAGE_KEYS.dailyShloka]);

  assert.equal(localDateKey(new Date(2026, 0, 5)), '2026-01-05');
  assert.deepEqual(indexToVerse(0), { chapter: 1, verse: 1 });
  assert.deepEqual(indexToVerse(699), { chapter: 18, verse: 78 });
  assert.deepEqual(indexToVerse(700), { chapter: 1, verse: 1 }); // wraps after the 700th shloka
  assert.equal(verseToIndex({ chapter: 18, verse: 78 }), 699);
});

test('themes meet WCAG AA contrast for text and accents', () => {
  for (const theme of Object.values(THEMES)) {
    const c = theme.colors;
    for (const bg of [c.bg, c.surface, c.surfaceAlt]) {
      assert.ok(contrastRatio(c.text, bg) >= 7, `${theme.name} text on ${bg}`);
      assert.ok(contrastRatio(c.textSecondary, bg) >= 4.5, `${theme.name} secondary on ${bg}`);
      assert.ok(contrastRatio(c.accent, bg) >= 4.5, `${theme.name} accent on ${bg}`);
    }
    assert.ok(contrastRatio(c.onAccent, c.accent) >= 4.5, `${theme.name} onAccent`);
    assert.ok(contrastRatio(c.text, c.highlight) >= 4.5, `${theme.name} highlight`);
  }
  assert.equal(resolveThemeName('system', 'dark'), 'dark');
  assert.equal(resolveThemeName('system', null), 'light');
  assert.equal(resolveThemeName('sepia', 'dark'), 'sepia');
});

test('topics: unique ids, valid references, no duplicate verses per topic, notes present', () => {
  const ids = new Set<string>();
  assert.ok(TOPICS.length >= 18);
  for (const t of TOPICS) {
    assert.ok(!ids.has(t.id), `duplicate topic ${t.id}`);
    ids.add(t.id);
    assert.ok(t.title && t.titleHi && t.summary);
    assert.ok(t.verses.length >= 3, `${t.id} has too few verses`);
    const seen = new Set<string>();
    for (const v of t.verses) {
      assert.ok(v.chapter >= 1 && v.chapter <= 18, `${t.id}: chapter ${v.chapter}`);
      assert.ok(v.verse >= 1 && v.verse <= CHAPTER_VERSE_COUNTS[v.chapter - 1], `${t.id}: ${v.chapter}.${v.verse}`);
      assert.ok(v.note.length > 10 && v.note.length < 220, `${t.id} ${v.chapter}.${v.verse} note length`);
      const key = `${v.chapter}.${v.verse}`;
      assert.ok(!seen.has(key), `${t.id}: duplicate ${key}`);
      seen.add(key);
    }
  }
});

test('reminder helpers', () => {
  assert.deepEqual(clampTime(30, -5), { hour: 23, minute: 0 });
  assert.equal(formatReminderTime(8, 5), '8:05 AM');
  assert.equal(formatReminderTime(0, 0), '12:00 AM');
  assert.equal(formatReminderTime(13, 30), '1:30 PM');
  assert.deepEqual(parseTimeInput('07:45'), { hour: 7, minute: 45 });
  assert.equal(parseTimeInput('25:00'), null);
  const at = (h: number, m: number) => new Date(2026, 11, 1, h, m);
  assert.equal(shouldFireWebReminder(at(8, 10), 8, 0, null, '2026-12-01'), true);
  assert.equal(shouldFireWebReminder(at(7, 59), 8, 0, null, '2026-12-01'), false);
  assert.equal(shouldFireWebReminder(at(8, 10), 8, 0, '2026-12-01', '2026-12-01'), false);
  assert.equal(shouldFireWebReminder(at(21, 0), 8, 0, null, '2026-12-01'), false);
});

test('progress: reading days build a streak that survives until the end of the next day', () => {
  const day = (iso: string) => new Date(`${iso}T12:00:00`).getTime();
  let p: ProgressState = migrateProgress(null);
  assert.equal(currentStreak(p, '2026-03-10'), 0);
  p = setLastRead(p, 1, 1, day('2026-03-08'));
  p = markRead(p, 1, 1, undefined, day('2026-03-09'));
  p = setLastRead(p, 1, 2, day('2026-03-10'));
  assert.deepEqual(p.days, ['2026-03-08', '2026-03-09', '2026-03-10']);
  assert.equal(currentStreak(p, '2026-03-10'), 3);
  assert.equal(currentStreak(p, '2026-03-11'), 3, 'still alive the day after, until midnight passes without reading');
  assert.equal(currentStreak(p, '2026-03-12'), 0);
  // Opening the same verse again the same day does not add a duplicate day; invalid saved days are dropped.
  assert.equal(setLastRead(p, 1, 2, day('2026-03-10')), p);
  assert.deepEqual(migrateProgress({ completed: {}, days: ['2026-03-02', 'nope', 5, '2026-03-02'] }).days, ['2026-03-02']);
});
