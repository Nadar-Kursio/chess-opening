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

test('while a flip saves, the list names no count: the one it has is the other state’s', () => {
  assert.equal(recallNote({ isInRecall: false, due: null, onCover: false }), 'Out of Recall');
  assert.equal(recallNote({ isInRecall: true, due: null, onCover: false }), 'In Recall');
});

test('the course band says what switching off does, and once off, that its moves can still be recalled there only while some are due', () => {
  assert.match(recallNote({ isInRecall: true, due: 4, onCover: true }), /progress and crowns stay/);
  assert.equal(
    recallNote({ isInRecall: false, due: 4, onCover: true }),
    'Out of Recall: your daily round skips its moves. You can still recall them here, or switch it back on.',
  );
  const nothingDue = 'Out of Recall: your daily round skips its moves. Switch it back on any time.';
  assert.equal(recallNote({ isInRecall: false, due: 0, onCover: true }), nothingDue);
  assert.equal(recallNote({ isInRecall: false, due: null, onCover: true }), nothingDue, 'while a flip saves there is no link yet to point at');
});

test('Home names one course out of Recall, counts several, and adds what they have due', () => {
  assert.equal(outOfRecallLine(['London System'], 19), 'London System is out of Recall · 19 moves due');
  assert.equal(outOfRecallLine(['London System', 'Vienna Game'], 1), '2 courses are out of Recall · 1 move due');
  assert.equal(outOfRecallLine(['Vienna Game'], 0), 'Vienna Game is out of Recall');
});

test('a lesson’s own switch says what it does, that its moves can still be recalled there, and when its course is out anyway', () => {
  assert.equal(recallNote({ isInRecall: true, due: 3, onCover: false, onLesson: true }), 'Switch it off to keep the moves only this lesson teaches out of Recall.');
  assert.equal(
    recallNote({ isInRecall: false, due: 3, onCover: false, onLesson: true }),
    'Out of Recall: your daily round skips its moves. You can still recall them here, or switch it back on.',
  );
  assert.equal(recallNote({ isInRecall: false, due: 0, onCover: false, onLesson: true }), 'Out of Recall: your daily round skips its moves. Switch it back on any time.');
  for (const isInRecall of [true, false]) {
    assert.equal(recallNote({ isInRecall, due: 2, onCover: false, onLesson: true, isCourseOut: true }), 'The course is out of Recall, so this lesson’s moves are too.');
  }
});

test('Home counts the lessons out of Recall beside the courses', () => {
  assert.equal(outOfRecallLine([], 3, 1), '1 lesson is out of Recall · 3 moves due');
  assert.equal(outOfRecallLine([], 0, 2), '2 lessons are out of Recall');
  assert.equal(outOfRecallLine(['London System'], 5, 1), 'London System and 1 lesson are out of Recall · 5 moves due');
  assert.equal(outOfRecallLine(['London System', 'Vienna Game'], 0, 3), '2 courses and 3 lessons are out of Recall');
});

test('one vocabulary, every line passing the prose rules', () => {
  const lines = [
    ...[true, false].flatMap((isInRecall) => [null, 0, 1, 7].flatMap((due) => [true, false].map((onCover) => recallNote({ isInRecall, due, onCover })))),
    ...[true, false].flatMap((isInRecall) => [0, 2].flatMap((due) => [true, false].map((isCourseOut) => recallNote({ isInRecall, due, onCover: false, onLesson: true, isCourseOut })))),
    outOfRecallLine(['London System'], 3),
    outOfRecallLine(['London System', 'Vienna Game'], 0),
    outOfRecallLine(['London System'], 1, 2),
    outOfRecallLine([], 0, 1),
  ];
  for (const line of lines) {
    assert.doesNotMatch(line, /paus|waiting|daily practice/i);
    for (const r of rules) assert.ok(!r.re.test(line), `"${line}" breaks ${r.id}`);
  }
});
