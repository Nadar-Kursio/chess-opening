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
  const v = crownView(c, 'UTC', now);
  assert.deepEqual([v.goal, v.when, v.progress], ['Learn the chapter to start its crown.', null, null]);
});

test('the chapter wears its weakest move', () => {
  const gold = move(60, [[60, true], [30, true], [0, true]], 40);
  const silver = move(20, [[20, true], [10, true], [0, true]], 12);
  const bronze = move(5, [[5, true], [3, true]], 4);
  assert.equal(crownOf(true, keysOf(3), deck(gold, gold, gold), 'UTC', now).level, 3);
  assert.equal(crownOf(true, keysOf(3), deck(gold, silver, gold), 'UTC', now).level, 2);
  assert.equal(crownOf(true, keysOf(3), deck(gold, silver, bronze), 'UTC', now).level, 1);
  // A position listed twice counts once.
  assert.equal(crownOf(true, ['0', '0', '1'], deck(gold, gold), 'UTC', now).moves, 2);
});

test('a learned chapter with a move not yet in the deck: no crown, and no date promised for one', () => {
  const c = crownOf(true, keysOf(3), deck(move(0, [[0, true]], 3), move(0, [[0, true]], 5)), 'UTC', now);
  // The next check comes from the cards there are; the missing move keeps any level out of reach.
  assert.deepEqual([c.level, c.moves, c.ready, c.due, c.next, c.earnIn], [0, 3, 0, 0, 3, null]);
  const v = crownView(c, 'UTC', now);
  assert.equal(v.goal, 'Bronze needs every move found again on a later day.');
  assert.equal(v.when, 'Next check on Friday.');
  assert.equal(v.progress, 'Bronze so far: 0 of 3 moves.');
});

test('learned today: no crown yet, and the moves are due today', () => {
  const fresh = { added: ago(0), due: ago(0), answers: [] };
  const c = crownOf(true, keysOf(2), deck(fresh, fresh), 'UTC', now);
  assert.deepEqual([c.level, c.ready, c.due, c.next, c.earnIn], [0, 0, 2, 0, null]);
  const v = crownView(c, 'UTC', now);
  assert.equal(v.label, 'No crown yet');
  // Found again today they earn nothing yet, so no promise is made for today.
  assert.equal(v.goal, 'Bronze needs every move found again on a later day.');
  assert.equal(v.when, '2 moves due.');
  assert.equal(v.due, 2);
});

test('the goal names Recall and the day, then the next check', () => {
  // Drilled on the day of Learn, due on Friday: found in Recall then, both reach bronze that day.
  const c = crownOf(true, keysOf(2), deck(move(0, [[0, true]], 3), move(0, [[0, true]], 3)), 'UTC', now);
  assert.deepEqual([c.level, c.next, c.earnIn], [0, 3, 3]);
  const v = crownView(c, 'UTC', now);
  assert.equal(v.goal, "Find this chapter's moves in Recall on Friday to earn bronze.");
  assert.equal(v.when, 'Next check on Friday.');

  // Moves due on different days: the goal leads with the day bronze comes, the check follows.
  const spread = crownView(crownOf(true, keysOf(2), deck(move(0, [[0, true]], 1), move(0, [[0, true]], 3)), 'UTC', now), 'UTC', now);
  assert.equal(spread.goal, 'Bronze on Friday, if you find each move when Recall asks for it.');
  assert.equal(spread.when, 'Next check tomorrow.');

  // At bronze, a move due again in 3 days can't reach silver's 7 days then: the goal says what silver needs.
  const short = crownOf(true, keysOf(1), deck(move(4, [[4, true], [1, true]], 2)), 'UTC', now);
  assert.deepEqual([short.level, short.earnIn], [1, null]);
  const sv = crownView(short, 'UTC', now);
  assert.equal(sv.goal, 'Silver needs every move found again 7 or more days later.');
  assert.equal(sv.when, 'Next check on Thursday.');
  assert.equal(sv.progress, 'Silver so far: 0 of 1 move.');
});

test('practising a move sooner restarts its gap, so the promised day moves with it', () => {
  // Due Friday, but drilled again today: the gap now counts from today.
  const m = move(0, [[0, true]], 3);
  const drilled = { ...m, answers: [...m.answers, { at: new Date(now.getTime() + 1000), found: true }] };
  assert.equal(moveGap(drilled, UTC).gap, 0);
});

test('at gold there is nothing more to earn, only the next check', () => {
  const c = crownOf(true, keysOf(1), deck(move(60, [[60, true], [30, true], [0, true]], 40)), 'UTC', now);
  const v = crownView(c, 'UTC', now);
  assert.equal(v.label, 'Gold crown');
  assert.equal(v.goal, 'Every move found again 21 or more days later.');
  assert.equal(v.when, 'Next check on 17 Jan.');
  assert.equal(v.progress, null);
});

test('overdue moves keep their level; the due line only counts them', () => {
  // Silver, with one move a week overdue: still silver, and nothing claims it can be lost.
  const late = move(30, [[30, true], [20, true], [10, true]], -7);
  const fine = move(30, [[30, true], [20, true], [10, true]], 20);
  const c = crownOf(true, keysOf(2), deck(late, fine), 'UTC', now);
  assert.deepEqual([c.level, c.due], [2, 1]);
  const v = crownView(c, 'UTC', now);
  assert.equal(v.when, '1 move due.');
  // Found today it was last answered 10 days ago, short of gold's 21.
  assert.equal(v.goal, 'Gold needs every move found again 21 or more days later.');
  for (const line of [v.goal, v.when, v.progress]) assert.doesNotMatch(line ?? '', /keep/i);

  // Overdue long enough that finding it today earns the next level.
  const ready = crownOf(true, keysOf(1), deck(move(30, [[30, true], [25, true]], -1)), 'UTC', now);
  assert.deepEqual([ready.level, ready.earnIn], [1, 0]);
  assert.equal(crownView(ready, 'UTC', now).goal, 'Find the due moves in Recall today to earn silver.');
});

test('the course line counts chapters by level, and hides before anything is learned', () => {
  const at = (level: 0 | 1 | 2 | 3, learned = true) => ({ learned, level, moves: 4, ready: 0, due: 0, next: null, earnIn: null });
  assert.equal(memoryLine(crownSummary([at(0, false), at(0, false)])), null);
  assert.equal(memoryLine(crownSummary([at(0), at(0, false)])), 'Memory: no chapter crowned yet');
  assert.equal(memoryLine(crownSummary([at(1), at(1), at(0)])), 'Memory: 2 of 3 chapters crowned');
  assert.equal(memoryLine(crownSummary([at(2), at(1), at(0)])), 'Memory: 2 of 3 chapters crowned, 1 at silver or better');
  assert.equal(memoryLine(crownSummary([at(3), at(2), at(1)])), 'Memory: 3 of 3 chapters crowned, 1 at gold');
  assert.deepEqual(crownSummary([at(3), at(2), at(1)]).byLevel, [0, 1, 1, 1]);
});
