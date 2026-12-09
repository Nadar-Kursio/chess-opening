import assert from 'node:assert/strict';
import { test } from 'node:test';
import { comesBack, interval, isStreakMilestone, levelTravel, milestoneOf, type Snapshot } from '../src/lib/moments.ts';

const base: Snapshot = { xp: 300, level: { level: 3, name: 'Knight', into: 0, span: 300 }, streak: 4, crowns: {}, courses: 0, chapters: 1 };
const after = (patch: Partial<Snapshot>): Snapshot => ({ ...base, ...patch });

test('streak milestones are the round runs, not every day', () => {
  for (const n of [7, 14, 30, 50, 100, 200, 365]) assert.ok(isStreakMilestone(n), `${n}`);
  for (const n of [1, 2, 6, 8, 15, 29, 99, 150, 366]) assert.ok(!isStreakMilestone(n), `${n}`);
});

test('an ordinary session is no milestone', () => {
  assert.equal(milestoneOf(base, after({ xp: 340, level: { ...base.level, into: 40 } })), null);
  // A streak that grows to a day that isn't a milestone, or a learner who already practised today.
  assert.equal(milestoneOf(base, after({ streak: 5 })), null);
  assert.equal(milestoneOf(after({ streak: 7 }), after({ streak: 7 })), null);
});

test('the biggest thing a session moved wins', () => {
  assert.deepEqual(milestoneOf(base, after({ courses: 1, chapters: 2, streak: 7 })), { kind: 'course' });
  assert.deepEqual(milestoneOf(base, after({ chapters: 2, crowns: { 'london/main': 1 } })), { kind: 'chapter' });
  assert.deepEqual(milestoneOf(base, after({ crowns: { 'london/main': 1 } })), { kind: 'crown', level: 1, chapter: 'london/main', more: 0 });
  assert.deepEqual(milestoneOf(after({ streak: 6 }), after({ streak: 7 })), { kind: 'streak', days: 7 });
  assert.deepEqual(milestoneOf(base, after({ level: { level: 4, name: 'Knight', into: 10, span: 400 } })), { kind: 'level', level: 4, name: 'Knight' });
  // Chapters are only compared within one course.
  assert.equal(milestoneOf(after({ chapters: null }), after({ chapters: 3 })), null);
});

test('a crown milestone is any chapter reaching a new level, even while another drops', () => {
  const was = after({ crowns: { 'london/main': 2, 'london/qgd': 1 } });
  assert.deepEqual(milestoneOf(was, after({ crowns: { 'london/main': 3, 'london/qgd': 1 } })), { kind: 'crown', level: 3, chapter: 'london/main', more: 0 });
  // A miss reset one chapter while two rose: the higher is named, the other counted.
  assert.deepEqual(milestoneOf(was, after({ crowns: { 'london/main': 2, 'london/qgd': 2, 'london/kid': 1 } })), { kind: 'crown', level: 2, chapter: 'london/qgd', more: 1 });
  assert.equal(milestoneOf(was, after({ crowns: { 'london/main': 2 } })), null);
  // Two rising to the same level: the first is named.
  assert.deepEqual(milestoneOf(base, after({ crowns: { 'london/main': 1, 'london/qgd': 1 } })), { kind: 'crown', level: 1, chapter: 'london/main', more: 1 });
});

test('a Learn session earns no crown, even when its chapter already had history', () => {
  // Drill and games had answered these moves on other days; Learn makes the chapter count at gold.
  const lit = after({ crowns: { 'london/main': 3 } });
  assert.equal(milestoneOf(base, lit, { learn: true }), null);
  assert.deepEqual(milestoneOf(base, lit), { kind: 'crown', level: 3, chapter: 'london/main', more: 0 });
  // Learn still finishes a chapter or reaches a streak milestone.
  assert.deepEqual(milestoneOf(after({ streak: 6 }), after({ streak: 7, crowns: { 'london/main': 3 } }), { learn: true }), { kind: 'streak', days: 7 });
});

test('the XP bar travels from where the level stood to where it stands', () => {
  const moved = levelTravel(after({ level: { ...base.level, into: 60 } }), after({ xp: 390, level: { ...base.level, into: 150 } }));
  assert.equal(moved.gained, 90);
  assert.equal(moved.from, 0.2);
  assert.equal(moved.to, 0.5);
  // A level up fills the new level's bar from empty.
  const up = levelTravel(base, after({ xp: 420, level: { level: 4, name: 'Knight', into: 120, span: 400 } }));
  assert.deepEqual(up, { gained: 120, from: 0, to: 0.3 });
});

test('what comes back lists each miss and groups the finds by when', () => {
  const rows = comesBack([
    { num: '9.Ne5', hit: false, days: 1, repeat: false },
    { num: '5.e3', hit: true, days: 3, repeat: false },
    { num: '6.Bd3', hit: true, days: 3, repeat: false },
    { num: '7.O-O', hit: true, days: 9, repeat: false },
    { num: '8.c3', hit: true, days: null, repeat: false },
    { num: '4.Nf3', hit: true, days: 3, repeat: true },
  ]);
  assert.deepEqual(
    rows.map((r) => [r.label, r.when, r.at]),
    [
      ['9.Ne5', 'tomorrow', 0],
      ['2 moves', 'in 3 days', undefined],
      ['7.O-O', 'in 9 days', undefined],
      ['1 move', 'as before', undefined],
    ],
  );
  assert.equal(interval(30), 'in 4 weeks');
});
