import assert from 'node:assert/strict';
import test from 'node:test';
import { adhyayaLabel, devanagariNumber, shlokaCountLabel, verseRefLabel } from '../sanskrit.ts';

test('devanagariNumber converts ASCII digits', () => {
  assert.equal(devanagariNumber(0), '०');
  assert.equal(devanagariNumber(47), '४७');
  assert.equal(devanagariNumber(18), '१८');
});

test('Sanskrit labels', () => {
  assert.equal(adhyayaLabel(2), 'अध्याय २');
  assert.equal(verseRefLabel(2, 47), 'अध्याय २ · श्लोक ४७');
  assert.equal(shlokaCountLabel(72), '७२ श्लोकाः');
});
