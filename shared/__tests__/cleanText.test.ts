import assert from 'node:assert/strict';
import test from 'node:test';
import { shlokaLines, bindClosing, cleanSourceText, parseVerseRange, stripVerseMarker } from '../text.ts';
import { extractEntries } from '../verseContent.ts';
import { fromSourceVerse } from '../numbering.ts';
import type { Verse } from '../types.ts';

test('verse ranges are removed from the start of a translation', () => {
  assert.equal(stripVerseMarker('।।1.4 -- 1.6।। यहाँ बड़े'), 'यहाँ बड़े');
  assert.equal(stripVerseMarker('।।1.4 --1.6।।\u00a0व्याख्या'), 'व्याख्या');
  assert.equal(stripVerseMarker('।।7.4 -- 7.5।। \u00a0पृथ्वी'), 'पृथ्वी');
  assert.equal(stripVerseMarker('।।1.34 -- 1.35।। (टिप्पणी प0 24.1) आचार्य'), '(टिप्पणी प0 24.1) आचार्य');
  assert.equal(stripVerseMarker('।।2.47।। कर्म'), 'कर्म'); // single markers still work
  assert.equal(stripVerseMarker('1.3. "Behold'), '"Behold');
});

test('the verse range is reported, in the app numbering', () => {
  assert.equal(parseVerseRange('।।1.4 -- 1.6।। यहाँ'), '1.4–1.6');
  assert.equal(parseVerseRange('।।2.47।। कर्म'), null);
  assert.equal(parseVerseRange('।।13.3 -- 13.4।। x', fromSourceVerse), '13.2–13.3'); // chapter 13 source numbers shift by one
});

test('footnote references are removed and spacing is repaired', () => {
  assert.equal(cleanSourceText('।।1.1।। धृतराष्ट्र बोले (टिप्पणी प0 1.2) - हे संजय! (टिप्पणी प0 1.3) धर्म'), 'धृतराष्ट्र बोले - हे संजय! धर्म');
  assert.equal(cleanSourceText('करूँगा \u00a0(टिप्पणी प0 6)\u00a0। इस तरह'), 'करूँगा। इस तरह');
  assert.equal(cleanSourceText('।।2.16।। (टिप्पणी प0 55) असत् का'), 'असत् का');
  assert.equal(cleanSourceText('(टिप्पणी प0 397.1)।'), '।'.trim());
});

test('a vowel sign typed twice is collapsed, other text is kept', () => {
  assert.equal(cleanSourceText('रूपा बनी हुुई मेरेे'), 'रूपा बनी हुई मेरे');
  assert.equal(cleanSourceText('पाण्डवोंको'), 'पाण्डवोंको');
});

test('English hard line breaks are joined, paragraphs kept', () => {
  assert.equal(cleanSourceText('1.3. "Behold, O Teacher!\narrayed by the son', { joinLines: true }), '"Behold, O Teacher! arrayed by the son');
  assert.equal(cleanSourceText('one\ntwo\n\nthree', { joinLines: true }), 'one two\n\nthree');
  assert.equal(cleanSourceText('one\ntwo'), 'one\ntwo'); // only when asked
});

test('closing danda and verse number stay with the last word', () => {
  const NB = '\u00a0';
  assert.equal(bindClosing('धृतराष्ट्र उवाच |'), `धृतराष्ट्र उवाच${NB}|`.replace(`उवाच${NB}|`, `उवाच${NB}|`));
  assert.equal(bindClosing('मामकाः सञ्जय ||१-१||'), `मामकाः सञ्जय${NB}|\u2060|\u2060१\u2011१|\u2060|`);
  assert.equal(bindClosing('a b ।। १-१ ।।'), `a b${NB}।\u2060।${NB}१\u2011१${NB}।\u2060।`);
  assert.equal(bindClosing('एकः'), 'एकः');
  assert.equal(bindClosing('l1 w |\nl2 x ||१-१||'), `l1 w${NB}|\nl2 x${NB}|\u2060|\u2060१\u2011१|\u2060|`);
});

test('entries expose a clean text and their range', () => {
  const verse = {
    chapter: 1, verse: 4, slok: 's', _id: 'BG1.4',
    rams: { ht: '।।1.4 -- 1.6।। यहाँ (टिप्पणी प0 6) बड़े', hc: '।।1.4 --1.6।।\u00a0व्याख्या' },
    siva: { et: '1.4. Here are\nheroes' },
  } as unknown as Verse;
  const entries = extractEntries(verse);
  const hi = entries.find((e) => e.id === 'rams:ht')!;
  assert.equal(hi.text, 'यहाँ बड़े');
  assert.equal(hi.range, '1.4–1.6');
  assert.equal(entries.find((e) => e.id === 'siva:et')!.text, 'Here are heroes');
  assert.equal(entries.find((e) => e.id === 'siva:et')!.range, null);
});

test('shlokaLines: four short lines, closing marks glued to the last word, number only when asked', () => {
  const src = 'उद्धरेदात्मनात्मानं नात्मानमवसादयेत् |\nआत्मैव ह्यात्मनो बन्धुरात्मैव रिपुरात्मनः ||६-५||';
  const plain = shlokaLines(src);
  assert.equal(plain.length, 4);
  assert.equal(plain[0], 'उद्धरेदात्मनात्मानं');
  assert.ok(plain[1].startsWith('नात्मानमवसादयेत्'));
  assert.ok(plain[1].endsWith('।'));
  assert.ok(plain[3].endsWith('॥'));
  assert.ok(!plain.join('').includes('|'));
  assert.ok(!plain.join('').includes('६-५'));
  const numbered = shlokaLines(src, '५');
  assert.ok(numbered[3].replace(/\u2060/gu, '').endsWith('॥५॥'));
  for (const line of numbered) assert.ok(!/^[।॥\u2060]/u.test(line), `line starts with a mark: ${line}`);
  // Speaker lines stay whole; the closing mark never ends up on a line of its own.
  const intro = shlokaLines('धृतराष्ट्र उवाच |\nधर्मक्षेत्रे कुरुक्षेत्रे समवेता युयुत्सवः |\nमामकाः पाण्डवाश्चैव किमकुर्वत सञ्जय ||१-१||', '१');
  assert.equal(intro[0].replace(/\u00a0|\u2060/gu, ' '), 'धृतराष्ट्र उवाच ।');
  assert.ok(intro.length >= 5);
  for (const line of intro) assert.ok(!/^[।॥]/u.test(line.replace(/\u2060/gu, '')));
});
