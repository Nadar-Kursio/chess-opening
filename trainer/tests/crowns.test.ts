import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crownOf, crownSummary, crownView, learnerDays, levelFor, memoryLine, moveGap, type MoveHistory } from '../src/lib/crowns.ts';

const DAY = 86_400_000;
// A Tuesday, at noon UTC.
const now = new Date('2026-12-08T12:00:00Z');
const ago = (days: number) => new Date(now.getTime() - days * DAY);
const UTC = learnerDays('UTC');

/** A move added `added` days ago, found (true) or missed (false) on the given days ago, due in `due` days. */
function move(added: number, answers: [number, boolean][], due = 3): MoveHistory {
  return { added: ago(added), due: ago(-due), answers: answers.map(([d, found]) => ({ at: ago(d), found })) };
}
const deck = (...moves: MoveHistory[]) => new Map(moves.map((m, i) => [String(i), m]));
const keysOf = (n: number) => Array.from({ length: n }, (_, i) => String(i));

test('the gap a level asks for', () => {
  assert.deepEqual([0, 1, 6, 7, 20, 21, 90].map(levelFor), [0, 1, 1, 2, 2, 3, 3]);
});

test('a move counts the gap from the answer before, or from its Learn for the first', () => {
  // Learned and drilled the same day: no gap yet.
  assert.equal(moveGap(move(0, [[0, true]]), UTC).gap, 0);
  // Found 3 days after Learn, with nothing in between.
  assert.equal(moveGap(move(3, [[0, true]]), UTC).gap, 3);
  // The largest gap found across: 2, then 8, then 1.
  assert.equal(moveGap(move(11, [[11, true], [9, true], [1, true], [0, true]]), UTC).gap, 8);
});

test('a miss sends the move back to the start, and the gap after it counts from the miss', () => {
  const m = move(40, [[40, true], [10, true], [2, false]]);
  assert.equal(moveGap(m, UTC).gap, 0);
  assert.equal(moveGap({ ...m, answers: [...m.answers, { at: ago(1), found: true }] }, UTC).gap, 1);
});

test('answers from before the card was added, as after a reset, do not count', () => {
  assert.equal(moveGap(move(2, [[30, true], [20, true], [2, true]]), UTC).gap, 0);
});

test('gaps are learner days: late evening to the next morning is a day', () => {
  const m: MoveHistory = { added: new Date('2026-12-01T22:30:00Z'), due: now, answers: [{ at: new Date('2026-12-02T07:00:00Z'), found: true }] };
  assert.equal(moveGap(m, UTC).gap, 1);
  // The same two instants in Los Angeles fall on one day.
  assert.equal(moveGap(m, learnerDays('America/Los_Angeles')).gap, 0);
});

test('a chapter not learned has no crown, whatever its moves hold', () => {
  const c = crownOf(false, keysOf(2), deck(move(30, [[0, true]]), move(30, [[0, true]])), 'UTC', now);
  assert.equal(c.level, 0);
  assert.equal(c.next, null);
  assert.equal(crownView(c, 'UTC', now).progress, 'Learn the chapter to start its crown.');
});

test('the chapter wears its weakest move', () => {
  const gold = move(60, [[60, true], [30, true], [0, true]], 40);
  const silver = move(20, [[20, true], [10, true], [0, true]], 12);
  const bronze = move(5, [[5, true], [3, true]], 4);
  assert.equal(crownOf(true, keysOf(3), deck(gold, gold, gold), 'UTC', now).level, 3);
  assert.equal(crownOf(true, keysOf(3), deck(gold, silver, gold), 'UTC', now).level, 2);
  assert.equal(crownOf(true, keysOf(3), deck(gold, silver, bronze), 'UTC', now).level, 1);
  // A move with no card yet holds the chapter at no crown.
  assert.equal(crownOf(true, keysOf(3), deck(gold, gold), 'UTC', now).level, 0);
  // A position listed twice counts once.
  assert.equal(crownOf(true, ['0', '0', '1'], deck(gold, gold), 'UTC', now).moves, 2);
});

test('learned today: no crown yet, and the moves are due today', () => {
  const fresh = { added: ago(0), due: ago(0), answers: [] };
  const c = crownOf(true, keysOf(2), deck(fresh, fresh), 'UTC', now);
  assert.deepEqual([c.level, c.ready, c.due, c.overdue, c.next, c.earnIn], [0, 0, 2, false, 0, null]);
  const v = crownView(c, 'UTC', now);
  assert.equal(v.label, 'No crown yet');
  assert.equal(v.progress, 'Bronze: 0 of 2 moves found again after a day or more.');
  assert.equal(v.due, '2 moves due today. Recall them, then find them again on a later day to earn bronze.');
});

test('the next check names the day and what finding the moves then earns', () => {
  // Drilled on the day of Learn, due on Friday: found then, both reach bronze that day.
  const c = crownOf(true, keysOf(2), deck(move(0, [[0, true]], 3), move(0, [[0, true]], 3)), 'UTC', now);
  assert.deepEqual([c.level, c.next, c.earnIn], [0, 3, 3]);
  assert.equal(crownView(c, 'UTC', now).next, 'Next check on Friday. Find these moves then to earn bronze.');

  // Moves due on different days: bronze comes with the last of them.
  const spread = crownOf(true, keysOf(2), deck(move(0, [[0, true]], 1), move(0, [[0, true]], 3)), 'UTC', now);
  assert.equal(crownView(spread, 'UTC', now).next, "Next check tomorrow. Find each move when it's due to earn bronze on Friday.");

  // At bronze, a move due again in 3 days can't reach silver's week then: only the date is given.
  const short = crownOf(true, keysOf(1), deck(move(4, [[4, true], [1, true]], 2)), 'UTC', now);
  assert.deepEqual([short.level, short.earnIn], [1, null]);
  assert.equal(crownView(short, 'UTC', now).next, 'Next check on Thursday.');
  assert.equal(crownView(short, 'UTC', now).progress, 'Silver: 0 of 1 move found again after a week or more.');
});

test('at gold the next check keeps it, with nothing more to earn', () => {
  const c = crownOf(true, keysOf(1), deck(move(60, [[60, true], [30, true], [0, true]], 40)), 'UTC', now);
  const v = crownView(c, 'UTC', now);
  assert.equal(v.label, 'Gold crown');
  assert.equal(v.progress, 'Every move found again after three weeks or more.');
  assert.equal(v.next, 'Next check on 17 Jan.');
});

test('overdue moves keep their level and ask to be recalled', () => {
  // Silver, with one move a week overdue: still silver.
  const late = move(30, [[30, true], [20, true], [10, true]], -7);
  const fine = move(30, [[30, true], [20, true], [10, true]], 20);
  const c = crownOf(true, keysOf(2), deck(late, fine), 'UTC', now);
  assert.deepEqual([c.level, c.due, c.overdue], [2, 1, true]);
  // Found today it was last answered 10 days ago, short of gold's three weeks.
  assert.equal(crownView(c, 'UTC', now).due, '1 move due. Recall it to keep silver.');

  // Overdue long enough that finding it today earns the next level.
  const ready = crownOf(true, keysOf(1), deck(move(30, [[30, true], [25, true]], -1)), 'UTC', now);
  assert.deepEqual([ready.level, ready.earnIn], [1, 0]);
  assert.equal(crownView(ready, 'UTC', now).due, '1 move due. Recall it to earn silver.');
});

test('the course line counts chapters by level, and hides before anything is learned', () => {
  const at = (level: 0 | 1 | 2 | 3, learned = true) => ({ learned, level, moves: 4, ready: 0, due: 0, overdue: false, next: null, earnIn: null });
  assert.equal(memoryLine(crownSummary([at(0, false), at(0, false)])), null);
  assert.equal(memoryLine(crownSummary([at(0), at(0, false)])), 'Memory: no chapter crowned yet');
  assert.equal(memoryLine(crownSummary([at(1), at(1), at(0)])), 'Memory: 2 of 3 chapters crowned');
  assert.equal(memoryLine(crownSummary([at(2), at(1), at(0)])), 'Memory: 2 of 3 chapters crowned, 1 at silver or better');
  assert.equal(memoryLine(crownSummary([at(3), at(2), at(1)])), 'Memory: 3 of 3 chapters crowned, 1 at gold');
  assert.deepEqual(crownSummary([at(3), at(2), { ...at(1), overdue: true }]).byLevel, [0, 1, 1, 1]);
});
