import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { outOfRecallLine, recallNote } from '../src/lib/inRecall.ts';

const prose = JSON.parse(readFileSync(path.join(import.meta.dirname, '..', '..', 'tests', 'prose.json'), 'utf8')) as {
  rules: { id: string; pattern: string }[];
};
const rules = prose.rules.map((r) => ({ id: r.id, re: new RegExp(r.pattern, 'iu') }));

test('the Recall list names each course’s count, in Recall or out of it', () => {
  assert.equal(recallNote({ isInRecall: true, due: 12, onCover: false }), '12 due today');
  assert.equal(recallNote({ isInRecall: true, due: 0, onCover: false }), 'Nothing due today');
  assert.equal(recallNote({ isInRecall: false, due: 19, onCover: false }), 'Out of Recall · 19 due');
  assert.equal(recallNote({ isInRecall: false, due: 0, onCover: false }), 'Out of Recall');
});

test('the course band says what switching off does, and once off, how to bring its moves back', () => {
  assert.match(recallNote({ isInRecall: true, due: 5, onCover: true }), /progress and crowns stay/);
  assert.equal(recallNote({ isInRecall: false, due: 1, onCover: true }), 'Out of Recall, with 1 move due. Switch it back on to recall them.');
  assert.equal(recallNote({ isInRecall: false, due: 0, onCover: true }), 'Out of Recall. Switch it back on any time.');
});

test('Home names one course out of Recall, counts several, and adds what they have due', () => {
  assert.equal(outOfRecallLine(['London System'], 19), 'London System is out of Recall · 19 moves due');
  assert.equal(outOfRecallLine(['London System', 'Vienna Game'], 1), '2 courses are out of Recall · 1 move due');
  assert.equal(outOfRecallLine(['Vienna Game'], 0), 'Vienna Game is out of Recall');
});

test('one vocabulary, every line passing the prose rules', () => {
  const lines = [
    ...[true, false].flatMap((isInRecall) => [0, 1, 7].flatMap((due) => [true, false].map((onCover) => recallNote({ isInRecall, due, onCover })))),
    outOfRecallLine(['London System'], 3),
    outOfRecallLine(['London System', 'Vienna Game'], 0),
  ];
  for (const line of lines) {
    assert.doesNotMatch(line, /paus|waiting|daily practice/i);
    for (const r of rules) assert.ok(!r.re.test(line), `"${line}" breaks ${r.id}`);
  }
});
