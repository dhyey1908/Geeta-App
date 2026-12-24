import test from 'node:test';
import assert from 'node:assert/strict';
import { primaryTranslation, isSkippedVerseText } from '../verseContent.ts';
import type { Verse } from '../types.ts';

const base = { chapter: 4, verse: 33, slok: 'x' } as unknown as Verse;

test('placeholder text is detected', () => {
  assert.equal(isSkippedVerseText('Swami Sivananda did not comment on this sloka'), true);
  assert.equal(isSkippedVerseText('He who is calm'), false);
});

test('an English translation falls back to another translator when Sivananda skipped the verse', () => {
  const v = { ...base, siva: { author: 'a', et: 'Swami Sivananda did not comment on this sloka' }, prabhu: { author: 'p', et: 'O chastiser of the enemy, knowledge is better.' } } as unknown as Verse;
  assert.equal(primaryTranslation(v, 'en')?.text, 'O chastiser of the enemy, knowledge is better.');
});

test('Hindi falls back to Tejomayananda, and is null when nobody wrote it', () => {
  const v = { ...base, rams: { author: 'r', ht: 'Swami Ramsukhdas did not comment on this sloka' }, tej: { author: 't', ht: '।।4.33।। हे परन्तप ! ज्ञानयज्ञ श्रेष्ठ है।' } } as unknown as Verse;
  assert.equal(primaryTranslation(v, 'hi')?.text, 'हे परन्तप ! ज्ञानयज्ञ श्रेष्ठ है।');
  const none = { ...base, rams: { author: 'r', ht: 'Swami Ramsukhdas did not comment on this sloka' } } as unknown as Verse;
  assert.equal(primaryTranslation(none, 'hi'), null);
});

import { cleanGujarati } from '../gujarati.ts';
test('stray Devanagari letters inside Gujarati are rewritten in Gujarati script', () => {
  assert.equal(cleanGujarati('સાંख्યયોગ'), 'સાંખ્યયોગ');
  assert.equal(cleanGujarati('કર્મ ।'), 'કર્મ ।');
});

import { cleanSourceText } from '../text.ts';
test('18.2 label and stray question mark are cleaned', () => {
  assert.equal(cleanSourceText('Hindi Translation By Swami Ramsukhdas।।18.2।।श्रीभगवान् बोले -- यज्ञ? दान और तप'), 'श्रीभगवान् बोले -- यज्ञ, दान और तप');
});
