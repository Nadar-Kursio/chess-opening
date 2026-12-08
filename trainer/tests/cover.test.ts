import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COVER_COUNT, coverIndex } from '../src/lib/cover.ts';

test('a cover colour is stable and in range', () => {
  for (const id of ['london', 'friedliver', '']) {
    const i = coverIndex(id);
    assert.ok(i >= 0 && i < COVER_COUNT);
    assert.equal(coverIndex(id), i);
  }
});

test('the repertoire courses each get their own colour', () => {
  const ids = ['ruylopez', 'sicilian', 'carokann', 'scandinavian', 'queensgambit', 'london', 'jobava'];
  assert.equal(new Set(ids.map(coverIndex)).size, ids.length);
});
