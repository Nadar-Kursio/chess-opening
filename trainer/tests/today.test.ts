import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clubPercent, clubShare, countWord, headline, movedPiece, shortName, todayPlan, type TodayInput } from '../src/lib/today.ts';

const next = { courseId: 'london', courseName: 'London System', chapter: 0, chapterName: 'Main Line vs ...e6: The Ne5 Attack', slug: 'ne5-attack', step: 'drill' as const };
const spar = { href: '/play/spar/london', courseName: 'London System', elo: [1200, 2000] as [number, number] };
const base: TodayInput = { due: 0, dueCourses: [], roundSize: 20, next: null, spar: null };

test('the headline says what today is', () => {
  assert.equal(headline({ ...base, due: 12, dueCourses: ['London System'], next }), 'Twelve moves are due back, then your London System drill.');
  assert.equal(headline({ ...base, due: 1, next: { ...next, step: 'learn' } }), 'One move is due back, then your next London System chapter.');
  assert.equal(headline({ ...base, due: 45 }), '45 moves are due back.');
  assert.equal(headline({ ...base, next: { ...next, step: 'quiz' } }), 'Up next: your London System quiz.');
  assert.equal(headline({ ...base, spar }), 'Every chapter is done. Time to spar.');
  assert.equal(headline(base), 'Every chapter is done and nothing is due.');
});

test('a course name reads inside a sentence', () => {
  assert.equal(shortName('London: the Poisoned b2-Pawn'), 'Poisoned b2-Pawn');
  assert.equal(shortName('The Elephant Trap'), 'Elephant Trap');
  assert.equal(shortName('Caro-Kann Defence'), 'Caro-Kann Defence');
  assert.equal(countWord(12), 'Twelve');
  assert.equal(countWord(13), '13');
});

test('the plan runs Recall, then the next step, then sparring', () => {
  const plan = todayPlan({ ...base, due: 25, dueCourses: ['London System', 'Scandinavian Defence', 'Sicilian Defence'], next, spar });
  assert.deepEqual(
    plan.map((p) => p.kind),
    ['recall', 'drill', 'spar'],
  );
  assert.equal(plan[0].sub, 'London System, Scandinavian Defence and 1 more, most likely forgotten first. 20 a round');
  assert.equal(plan[1].href, '/openings/london/ne5-attack/drill');
  assert.equal(plan[1].sub, 'Drill · London System, chapter 1');
  assert.equal(todayPlan(base).length, 0);
});

test('club coverage adds up what the learner has learned', () => {
  const { studied, available } = clubShare({ a: 20, b: 5.5, c: 0.5 }, ['a', 'c', 'unknown']);
  assert.equal(studied, 20.5);
  assert.equal(available, 26);
});

test('the cover piece is the one the hero move moves', () => {
  assert.equal(movedPiece('Bf4'), 'B');
  assert.equal(movedPiece('O-O-O'), 'K');
  assert.equal(movedPiece('exd5'), 'P');
  assert.equal(movedPiece(''), 'P');
});

test('club percentages: nothing studied is 0, a sliver is under 0.1, small shares keep a decimal', () => {
  assert.equal(clubPercent(0), '0');
  assert.equal(clubPercent(0.04), 'under 0.1');
  assert.equal(clubPercent(4.25), '4.3');
  assert.equal(clubPercent(88.2), '88');
});
