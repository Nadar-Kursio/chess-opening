import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import {
  EVOLUTIONS,
  RANK_LINES,
  evolutionFor,
  evolutionLevel,
  evolutionRanks,
  evolvedAt,
  evolvedLine,
  factLine,
  homeHopState,
  hopLine,
  longestGap,
  nextEvolution,
  nextEvolutionLine,
  sessionHopState,
  type HopFact,
} from '../src/lib/mascots.ts';
import { RANKS } from '../src/lib/xp.ts';

const prose = JSON.parse(readFileSync(path.join(import.meta.dirname, '..', '..', 'tests', 'prose.json'), 'utf8')) as {
  rules: { id: string; pattern: string }[];
};
const rules = prose.rules.map((r) => ({ id: r.id, re: new RegExp(r.pattern, 'iu') }));
const assertProse = (s: string) => {
  for (const r of rules) assert.ok(!r.re.test(s), `"${s}" breaks ${r.id}`);
};

test('four evolutions split the twelve ranks into bands, in order, each one gaining gear', () => {
  assert.deepEqual(
    EVOLUTIONS.map((e) => e.id),
    ['foal', 'squire', 'armoured', 'champion'],
  );
  assert.equal(EVOLUTIONS[0].rank, 0);
  for (let i = 1; i < EVOLUTIONS.length; i++) {
    assert.ok(EVOLUTIONS[i].rank > EVOLUTIONS[i - 1].rank, `${EVOLUTIONS[i].name} starts before the one below it`);
    assert.ok(EVOLUTIONS[i].gain, `${EVOLUTIONS[i].name} gains nothing`);
  }
  assert.ok(EVOLUTIONS.at(-1)!.rank < RANKS.length);
});

test('the evolution follows the level through the rank bands', () => {
  const at = (level: number) => evolutionFor(level).id;
  assert.equal(at(1), 'foal');
  assert.equal(at(4), 'foal');
  assert.equal(at(5), 'squire');
  assert.equal(at(12), 'squire');
  assert.equal(at(13), 'armoured');
  assert.equal(at(24), 'armoured');
  assert.equal(at(25), 'champion');
  assert.equal(at(99), 'champion');
  assert.deepEqual(EVOLUTIONS.map(evolutionLevel), [1, 5, 13, 25]);
  assert.equal(evolutionRanks(EVOLUTIONS[0]), 'Pawn and Knight');
  assert.equal(evolutionRanks(EVOLUTIONS[1]), 'Bishop, Rook and Queen');
  assert.equal(evolutionRanks(EVOLUTIONS[3]), 'FIDE Master, International Master, Grandmaster and World Champion');
});

test('a level-up names the evolution it reached, and what comes next', () => {
  assert.equal(evolvedAt(5, 4)?.id, 'squire');
  assert.equal(evolvedAt(14, 11)?.id, 'armoured');
  assert.equal(evolvedLine(EVOLUTIONS[2]), 'Hop is a knight in armour now.');
  assert.equal(evolvedLine(EVOLUTIONS[1], true), 'Hop is a squire now, with a felt saddle cloth and a bridle.');
  assert.equal(evolvedAt(6, 5), null);
  assert.equal(nextEvolution(4)?.id, 'squire');
  assert.equal(nextEvolution(25), null);
  assert.equal(nextEvolutionLine(9), 'Next: Knight in armour at level 13, with a face plate, a breastplate and a plume.');
  assert.equal(nextEvolutionLine(30), 'Every evolution reached.');
});

test('Hop says what happened, built from the event', () => {
  assert.equal(factLine({ kind: 'crown', level: 2, chapter: 3, course: 'Caro-Kann Defence' }), 'Silver for chapter 3 of the Caro-Kann Defence.');
  assert.equal(factLine({ kind: 'crown', level: 1, chapter: 1, course: 'The Elephant Trap' }), 'Bronze for chapter 1 of the Elephant Trap.');
  assert.equal(factLine({ kind: 'crown', level: 1, chapter: 1, course: "Legal's Mate" }), "Bronze for chapter 1 of Legal's Mate.");
  assert.equal(factLine({ kind: 'crown', level: 3, chapter: 2, course: 'Scholar’s Mate' }), 'Gold for chapter 2 of Scholar’s Mate.');
  assert.equal(
    factLine({ kind: 'checkpoint', title: 'Foundation checkpoint', part: 'Part\u00a02\u00a0of\u00a03' }),
    'The Foundation checkpoint, part\u00a02\u00a0of\u00a03: passed from memory.',
  );
  assert.equal(factLine({ kind: 'checkpoint', title: 'Foundation checkpoint', part: null }), 'The Foundation checkpoint: passed from memory.');
  assert.equal(factLine({ kind: 'streak', days: 30 }), 'Day 30 in a row.');
  assert.equal(factLine({ kind: 'best', score: 42 }), '42 points. Your best Rush yet.');
  assert.equal(factLine({ kind: 'gap', move: '5...Nf6', days: 23 }), '5...Nf6 found again, 23 days after it was last asked.');
  assert.equal(factLine({ kind: 'run', moves: 12 }), '12 in a row without a slip.');
});

test('Hop keeps quiet about what is not notable', () => {
  assert.equal(factLine({ kind: 'gap', move: '3.e5', days: 6 }), null);
  assert.equal(factLine({ kind: 'run', moves: 9 }), null);
  assert.equal(hopLine([]), null);
  assert.equal(
    hopLine([
      { kind: 'run', moves: 4 },
      { kind: 'gap', move: '2.d4', days: 2 },
    ]),
    null,
  );
});

test('the most notable fact wins, whatever order the screen lists them in', () => {
  const facts: HopFact[] = [
    { kind: 'run', moves: 14 },
    { kind: 'gap', move: '7.Bd3', days: 30 },
    { kind: 'crown', level: 3, chapter: 2, course: 'London System' },
  ];
  assert.equal(hopLine(facts), 'Gold for chapter 2 of the London System.');
  assert.equal(hopLine(facts.slice(0, 2)), '7.Bd3 found again, 30 days after it was last asked.');
  assert.equal(hopLine([{ kind: 'gap', move: '7.Bd3', days: 3 }, facts[0]]), '14 in a row without a slip.');
});

test('every line Hop can say passes the prose rules', () => {
  const lines = [
    ...RANK_LINES,
    ...EVOLUTIONS.map((e) => e.gain ?? ''),
    ...EVOLUTIONS.map((e) => evolvedLine(e, true)),
    ...Array.from({ length: 60 }, (_, l) => nextEvolutionLine(l)),
    ...([1, 2, 3] as const).map((level) => factLine({ kind: 'crown', level, chapter: 4, course: 'Vienna Game' })!),
    factLine({ kind: 'checkpoint', title: 'Middlegame checkpoint', part: 'Part 1 of 2' })!,
    factLine({ kind: 'checkpoint', title: 'Middlegame checkpoint', part: null })!,
    factLine({ kind: 'best', score: 7 })!,
    factLine({ kind: 'streak', days: 100 })!,
    factLine({ kind: 'gap', move: '1.e4', days: 9 })!,
    factLine({ kind: 'run', moves: 10 })!,
  ];
  assert.equal(RANK_LINES.length, RANKS.length);
  for (const s of lines) assertProse(s);
});

test('in a session Hop watches the board, takes a right move well and winces at a miss', () => {
  assert.equal(sessionHopState({ tone: 'idle' }), 'watching');
  assert.equal(sessionHopState({ tone: 'good', grade: 'correct' }), 'found');
  assert.equal(sessionHopState({ tone: 'good', grade: 'repertoire' }), 'found');
  assert.equal(sessionHopState({ tone: 'good' }), 'found');
  assert.equal(sessionHopState({ tone: 'info', grade: 'fine' }), 'idle');
  assert.equal(sessionHopState({ tone: 'bad', grade: 'blunder' }), 'wince');
  assert.equal(sessionHopState({ tone: 'bad', grade: 'inaccuracy' }), 'wince');
  assert.equal(sessionHopState({ tone: 'bad' }), 'wince');
  assert.equal(sessionHopState({ tone: 'done' }), 'idle');
});

test('a Recall round remarks on the move found after the longest time away', () => {
  assert.deepEqual(
    longestGap([
      { move: '3.e5', hit: true, since: 4 },
      { move: '5...Nf6', hit: true, since: 23 },
      { move: '7.Bd3', hit: false, since: 40 },
      { move: '2.d4', hit: true, since: null },
    ]),
    [{ kind: 'gap', move: '5...Nf6', days: 23 }],
  );
  assert.deepEqual(longestGap([{ move: '2.d4', hit: true, since: null }]), []);
  assert.deepEqual(longestGap([{ move: '2.d4', hit: true, since: 0 }]), []);
});

test('on Home Hop dozes while the day\'s Recall round waits and wakes once it is done', () => {
  assert.equal(homeHopState({ left: 12, isDone: false }), 'drowsy');
  assert.equal(homeHopState({ left: 0, isDone: true }), 'ready');
  assert.equal(homeHopState({ left: 0, isDone: false }), 'idle');
});
