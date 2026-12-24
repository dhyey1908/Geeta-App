import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chunkByBytes, findMatchRanges, normalizeText, splitByMatches, stripVerseMarker, tokenize, utf8Length } from '../text.ts';
import { buildSearchRecord, createSearchIndex, parseVerseReference, pushSearchHistory, search } from '../search.ts';
import type { Chapter, Verse } from '../types.ts';

const chapters: Chapter[] = Array.from({ length: 18 }, (_, i) => ({
  chapter_number: i + 1,
  verses_count: 10,
  name: i === 1 ? 'सांख्ययोग' : `अध्याय${i + 1}`,
  translation: i === 1 ? 'Sankhya Yoga' : `Chapter name ${i + 1}`,
  transliteration: i === 1 ? 'Sānkhya Yog' : `T${i + 1}`,
  meaning: { en: i === 1 ? 'Transcendental Knowledge' : 'x', hi: i === 1 ? 'गीता का सार' : 'y' },
  summary: { en: '', hi: '' },
}));

const verse247: Verse = {
  _id: 'BG2.47',
  chapter: 2,
  verse: 47,
  slok: 'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन |\nमा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि ||२-४७||',
  transliteration: 'karmaṇyevādhikāraste mā phaleṣu kadācana .\nmā karmaphalaheturbhūrmā te saṅgo.astvakarmaṇi ||2-47||',
  rams: { author: 'Swami Ramsukhdas', ht: '।।2.47।। कर्तव्य-कर्म करनेमें ही तेरा अधिकार है, फलोंमें कभी नहीं।' },
  siva: { author: 'Swami Sivananda', et: '2.47 Thy right is to work only, but never with its fruits.' },
};

test('normalizeText strips Latin diacritics, punctuation, case and digits script', () => {
  assert.equal(normalizeText('Karmaṇyevādhikāraste, Mā!'), 'karmanyevadhikaraste ma');
  assert.equal(normalizeText('२-४७'), '2 47');
  assert.equal(normalizeText('  A   B '), 'a b');
  // anusvara / chandrabindu are treated as the same letter
  assert.equal(normalizeText('सँस्कृत'), normalizeText('संस्कृत'));
});

test('tokenize and highlight ranges map back to original text', () => {
  assert.deepEqual(tokenize('Karma, fruits'), ['karma', 'fruits']);
  const parts = splitByMatches('Karmaṇya karma', ['karma']);
  assert.deepEqual(
    parts.filter((p) => p.match).map((p) => p.text),
    ['Karma', 'karma'],
  );
  const dev = findMatchRanges('कर्मफल हेतु', ['कर्म']);
  assert.equal(dev.length, 1);
  assert.equal('कर्मफल हेतु'.slice(dev[0].start, dev[0].end), 'कर्म');
});

test('stripVerseMarker removes only leading verse numbers', () => {
  assert.equal(stripVerseMarker('।।2.47।। कर्म करने'), 'कर्म करने');
  assert.equal(stripVerseMarker('2.47 Thy right is to work'), 'Thy right is to work');
  assert.equal(stripVerseMarker('2.47।। व्याख्या-- text'), 'व्याख्या-- text');
  assert.equal(stripVerseMarker('Plain text with 2.47 inside'), 'Plain text with 2.47 inside');
});

test('chunkByBytes respects the UTF-8 byte limit and keeps all text', () => {
  const sentence = 'यह एक वाक्य है जो बहुत लंबा है। ';
  const text = sentence.repeat(30).trim();
  const chunks = chunkByBytes(text, 420);
  assert.ok(chunks.length > 1);
  for (const c of chunks) assert.ok(utf8Length(c) <= 420, `chunk too long: ${utf8Length(c)}`);
  assert.equal(chunks.join(' ').replace(/\s+/g, ' '), text.replace(/\s+/g, ' '));
  assert.deepEqual(chunkByBytes('short text', 420), ['short text']);
  assert.deepEqual(chunkByBytes('   ', 420), []);
});

test('parseVerseReference understands common formats and validates ranges', () => {
  assert.deepEqual(parseVerseReference('2.47'), { chapter: 2, verse: 47 });
  assert.deepEqual(parseVerseReference('2:47'), { chapter: 2, verse: 47 });
  assert.deepEqual(parseVerseReference('chapter 18 verse 78'), { chapter: 18, verse: 78 });
  assert.deepEqual(parseVerseReference('ch 2 v 47'), { chapter: 2, verse: 47 });
  assert.deepEqual(parseVerseReference('२.४७'), { chapter: 2, verse: 47 });
  assert.equal(parseVerseReference('2.99'), null); // chapter 2 has 72 verses
  assert.equal(parseVerseReference('19.1'), null);
  assert.equal(parseVerseReference('karma'), null);
});

test('search finds chapters, references, and verses across scripts', () => {
  const index = createSearchIndex();
  index.add(verse247);
  index.setGujarati(2, 47, 'તમારો અધિકાર ફક્ત કર્મ પર છે, ફળ પર નહીં.');

  assert.equal(index.size(), 1);

  const byName = search('sankhya', index, chapters, { chapter: null, lang: 'all' });
  assert.equal(byName.chapters[0].chapter.chapter_number, 2);

  const byRef = search('2.47', index, chapters, { chapter: null, lang: 'all' });
  assert.deepEqual(byRef.reference, { chapter: 2, verse: 47 });
  assert.equal(byRef.verses[0].verse, 47);

  // Latin transliteration typed without diacritics
  assert.equal(search('karmanyevadhikaraste', index, chapters, { chapter: null, lang: 'tr' }).verses.length, 1);
  // Sanskrit
  assert.equal(search('कर्मण्येवाधिकारस्ते', index, chapters, { chapter: null, lang: 'sa' }).verses.length, 1);
  // Hindi, English, Gujarati restricted by language filter
  assert.equal(search('अधिकार', index, chapters, { chapter: null, lang: 'hi' }).verses.length, 1);
  assert.equal(search('fruits', index, chapters, { chapter: null, lang: 'en' }).verses.length, 1);
  assert.equal(search('ફળ', index, chapters, { chapter: null, lang: 'gu' }).verses.length, 1);
  assert.equal(search('fruits', index, chapters, { chapter: null, lang: 'hi' }).verses.length, 0);
  // Chapter filter excludes
  assert.equal(search('fruits', index, chapters, { chapter: 3, lang: 'all' }).verses.length, 0);
  // Topic keyword search
  const topic = search('anger', index, chapters, { chapter: null, lang: 'all' });
  assert.ok(topic.topics.some((t) => t.topic.id === 'anger'));
  // Empty query
  assert.equal(search('   ', index, chapters, { chapter: null, lang: 'all' }).verses.length, 0);
});

test('search index record holds the Hindi and English translations', () => {
  const rec = buildSearchRecord(verse247);
  assert.match(rec.raw.hi, /अधिकार/);
  assert.doesNotMatch(rec.raw.hi, /^।।2\.47/); // verse marker stripped
  assert.match(rec.raw.en, /right is to work/);
  assert.doesNotMatch(rec.raw.en, /^2\.47/); // verse marker stripped
});

test('search history dedupes, trims and caps', () => {
  let h: string[] = [];
  h = pushSearchHistory(h, 'karma');
  h = pushSearchHistory(h, ' Karma ');
  h = pushSearchHistory(h, 'dharma');
  assert.deepEqual(h, ['dharma', 'Karma']);
  h = pushSearchHistory(h, 'x'); // too short
  assert.equal(h.length, 2);
  for (let i = 0; i < 30; i++) h = pushSearchHistory(h, `query ${i}`, 5);
  assert.equal(h.length, 5);
});
