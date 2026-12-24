import assert from 'node:assert/strict';
import test from 'node:test';
import { prepareSearch } from '../prepareSearch.ts';
import type { DownloadManager } from '../content.ts';

function fake(available: Record<number, number>) {
  let started = 0;
  const m = {
    refresh: async () => {},
    getState: () => ({ available }),
    downloadAll: async () => { started++; },
  } as unknown as DownloadManager;
  return { m, started: () => started };
}

test('downloads quietly when verses are missing and the connection allows it', async () => {
  const f = fake({ 1: 10 });
  assert.equal(await prepareSearch(f.m, () => true), true);
  assert.equal(f.started(), 1);
});

test('does nothing when everything is already saved', async () => {
  const f = fake(Object.fromEntries(Array.from({ length: 18 }, (_, i) => [i + 1, 100])));
  assert.equal(await prepareSearch(f.m, () => true), false);
  assert.equal(f.started(), 0);
});

test('waits when offline or on an expensive connection', async () => {
  const f = fake({});
  assert.equal(await prepareSearch(f.m, async () => false), false);
  assert.equal(f.started(), 0);
});
