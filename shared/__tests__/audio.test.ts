import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RECITATION_RATE, availableSpeechSources, normalizeForSpeech, recitationUrl, resolveSpeechLocale, speechText, splitForSpeech } from '../audio.ts';
import { CHAPTER_VERSE_COUNTS, RECITATION_BASE_URL, TOTAL_VERSES } from '../constants.ts';
import type { Verse } from '../types.ts';

const verse = {
  _id: 'BG2.47',
  chapter: 2,
  verse: 47,
  slok: 'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।\nमा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि॥२.४७॥',
  transliteration: 'karmaṇyevādhikāraste',
  rams: { author: 'Swami Ramsukhdas', ht: '।।2.47।। तेरा कर्म करने में ही अधिकार है।' },
  siva: { author: 'Swami Sivananda', et: '2.47 Thy right is to work only.' },
} as Verse;

test('normalizeForSpeech drops verse markers and joins lines but keeps pauses', () => {
  assert.equal(normalizeForSpeech('।।2.47।। तेरा कर्म करने में ही अधिकार है।'), 'तेरा कर्म करने में ही अधिकार है।');
  assert.equal(normalizeForSpeech('line one\nline two  ।।'), 'line one line two ।');
  assert.equal(normalizeForSpeech('सत्य॥2.47॥'), 'सत्य');
  assert.equal(normalizeForSpeech('सत्य॥२.४७॥'), 'सत्य'); // Devanagari digits, as the API returns them
  assert.equal(normalizeForSpeech('સત્ય॥૨.૪૭॥'), 'સત્ય');
});

test('speechText picks the right text per source', () => {
  assert.match(speechText(verse, 'sa', null), /^कर्मण्येवाधिकारस्ते/u);
  // The trailing verse-number marker is not read out.
  assert.ok(speechText(verse, 'sa', null).endsWith('सङ्गोऽस्त्वकर्मणि'));
  assert.equal(speechText(verse, 'hi', null), 'तेरा कर्म करने में ही अधिकार है।');
  assert.equal(speechText(verse, 'en', null), 'Thy right is to work only.');
  assert.equal(speechText(verse, 'gu', null), '');
  assert.equal(speechText(verse, 'gu', 'તમારો અધિકાર કર્મ પર છે'), 'તમારો અધિકાર કર્મ પર છે');
});

test('availableSpeechSources only offers sources that have text', () => {
  assert.deepEqual(availableSpeechSources(verse, false), ['sa', 'hi', 'en']);
  assert.deepEqual(availableSpeechSources(verse, true), ['sa', 'hi', 'gu', 'en']);
  const bare = { _id: 'x', chapter: 1, verse: 1, slok: 'ॐ', transliteration: '' } as Verse;
  assert.deepEqual(availableSpeechSources(bare, false), ['sa']);
});

test('resolveSpeechLocale prefers exact voices and falls back sensibly', () => {
  assert.deepEqual(resolveSpeechLocale('hi', ['en-US', 'hi_IN']), { locale: 'hi-IN', exact: true });
  // No Sanskrit voice: use Hindi and say it is a fallback.
  assert.deepEqual(resolveSpeechLocale('sa', ['en-US', 'hi-IN']), { locale: 'hi-IN', exact: false });
  assert.deepEqual(resolveSpeechLocale('sa', ['sa-IN', 'hi-IN']), { locale: 'sa-IN', exact: true });
  // Same language, other region.
  assert.deepEqual(resolveSpeechLocale('en', ['en-AU']), { locale: 'en-AU', exact: true });
  // Nothing usable.
  assert.equal(resolveSpeechLocale('gu', ['en-US', 'hi-IN']), null);
  // Device could not list voices: trust the first preferred locale.
  assert.deepEqual(resolveSpeechLocale('gu', []), { locale: 'gu-IN', exact: true });
});

test('splitForSpeech splits on sentence ends and respects the limit', () => {
  assert.deepEqual(splitForSpeech(''), []);
  assert.deepEqual(splitForSpeech('एक। दो। तीन।', 8), ['एक। दो।', 'तीन।']);
  const long = Array.from({ length: 60 }, (_, i) => `word${i}`).join(' ');
  const pieces = splitForSpeech(long, 50);
  assert.ok(pieces.length > 1);
  assert.ok(pieces.every((p) => p.length <= 50));
  assert.equal(pieces.join(' '), long);
});

test('recitationUrl builds {base}/{chapter}/{verse}.mp3 and rejects verses that do not exist', () => {
  assert.equal(recitationUrl(2, 47), `${RECITATION_BASE_URL}/2/47.mp3`);
  assert.equal(recitationUrl(18, 78), `${RECITATION_BASE_URL}/18/78.mp3`);
  assert.equal(recitationUrl(2, 73), null); // chapter 2 has 72 verses
  assert.equal(recitationUrl(0, 1), null);
  assert.equal(recitationUrl(19, 1), null);
  assert.equal(recitationUrl(1.5, 1), null);
  // A different host (your own hosting) works, with or without a trailing slash.
  assert.equal(recitationUrl(1, 1, 'https://cdn.example.com/chant/'), 'https://cdn.example.com/chant/1/1.mp3');
  assert.equal(recitationUrl(1, 1, 'https://cdn.example.com/chant'), 'https://cdn.example.com/chant/1/1.mp3');
});

test('recitationUrl gives one distinct URL for each of the 701 verses', () => {
  const urls = new Set<string>();
  CHAPTER_VERSE_COUNTS.forEach((count, i) => {
    for (let v = 1; v <= count; v++) urls.add(recitationUrl(i + 1, v) as string);
  });
  assert.equal(urls.size, TOTAL_VERSES);
  assert.equal(TOTAL_VERSES, 701);
});

test('recording speeds: slow is slower than normal, normal is untouched', () => {
  assert.equal(RECITATION_RATE.normal, 1);
  assert.ok(RECITATION_RATE.slow < RECITATION_RATE.normal);
});
