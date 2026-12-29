import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { badgeStates, type Totals, type Unlock } from '../src/lib/achievements.ts';
import {
  BARE,
  ITEMS,
  newItemsLine,
  newestIn,
  newlyEarned,
  outfitFor,
  unlockedItems,
  unseenItems,
  type Earned,
  type ItemId,
  type Picks,
  type WardrobeFacts,
} from '../src/lib/wardrobe.ts';

const prose = JSON.parse(readFileSync(path.join(import.meta.dirname, '..', '..', 'tests', 'prose.json'), 'utf8')) as {
  rules: { id: string; pattern: string }[];
};
const rules = prose.rules.map((r) => ({ id: r.id, re: new RegExp(r.pattern, 'iu') }));
const assertProse = (s: string) => {
  for (const r of rules) assert.ok(!r.re.test(s), `"${s}" breaks ${r.id}`);
};

const NOTHING: Totals = {
  moves: 0,
  learned: 0,
  longestStreak: 0,
  coursesFinished: 0,
  longTerm: 0,
  perfectQuizzes: 0,
  rushBest: 0,
  sparSessions: 0,
  gameSessions: 0,
  questDays: 0,
  goldCrowns: 0,
  trapsSprung: 0,
};

const facts = (f: Partial<WardrobeFacts> & { totals?: Partial<Totals>; unlocks?: Unlock[] } = {}): WardrobeFacts => {
  const { totals, unlocks, ...rest } = f;
  return {
    today: '2026-07-01',
    playedDays: [],
    level: 1,
    crowned: 0,
    badges: badgeStates({ ...NOTHING, ...totals }, unlocks ?? []),
    earned: {},
    ...rest,
  };
};
const NO_PICKS: Picks = { head: null, neck: null, back: null };
const earnedIds = (f: WardrobeFacts) => Object.keys(unlockedItems(f)).sort();

test('a new learner has nothing to wear', () => {
  assert.deepEqual(unlockedItems(facts()), {});
  assert.deepEqual(outfitFor({}, NO_PICKS, '2026-07-01'), BARE);
});

test('every item has a slot, a rule in plain words, and a window only if seasonal', () => {
  for (const item of ITEMS) {
    assert.ok(['head', 'neck', 'back'].includes(item.slot), item.id);
    assert.match(item.rule, /\.$/, item.id);
    assertProse(item.rule);
    if (item.season) assertProse(item.season.label);
  }
  assert.deepEqual(
    ITEMS.filter((i) => i.season).map((i) => i.id),
    ['santa', 'winter', 'party', 'witch', 'pumpkin', 'daisy'],
  );
});

test('earned pieces come from the badges, the level and the crowns', () => {
  assert.deepEqual(earnedIds(facts({ totals: { goldCrowns: 1 } })), ['laurel']);
  assert.deepEqual(earnedIds(facts({ totals: { coursesFinished: 1 } })), ['mortarboard']);
  assert.deepEqual(earnedIds(facts({ totals: { longestStreak: 6 } })), []);
  assert.deepEqual(earnedIds(facts({ totals: { longestStreak: 7 } })), ['ember']);
  assert.deepEqual(earnedIds(facts({ level: 9 })), []);
  assert.deepEqual(earnedIds(facts({ level: 10 })), ['bowtie']);
  assert.deepEqual(earnedIds(facts({ level: 20 })), ['bowtie', 'cape']);
  assert.deepEqual(earnedIds(facts({ crowned: 9 })), []);
  assert.deepEqual(earnedIds(facts({ crowned: 10 })), ['pennant']);
});

test('a badge piece counts from the day the badge was stored, today while it is only just met', () => {
  const stored = facts({ totals: { goldCrowns: 0 }, unlocks: [{ badge: 'crowned', tier: 0, at: '2026-03-02' }] });
  assert.equal(unlockedItems(stored).laurel, '2026-03-02');
  assert.equal(unlockedItems(facts({ totals: { goldCrowns: 2 } })).laurel, '2026-07-01');
  // The 7-day run is the streak badge's second tier.
  const run = facts({ unlocks: [{ badge: 'streak', tier: 1, at: '2026-05-10' }] });
  assert.equal(unlockedItems(run).ember, '2026-05-10');
});

test('the seasonal windows, edge to edge', () => {
  const on = (day: string): ItemId[] =>
    Object.keys(unlockedItems(facts({ today: day, playedDays: [day] }))).sort() as ItemId[];
  assert.deepEqual(on('2026-11-30'), []);
  assert.deepEqual(on('2026-12-01'), ['santa', 'winter']);
  assert.deepEqual(on('2026-12-30'), ['santa', 'winter']);
  assert.deepEqual(on('2026-12-31'), ['party', 'santa', 'winter']);
  assert.deepEqual(on('2027-01-01'), ['party', 'winter']);
  assert.deepEqual(on('2027-01-07'), ['party', 'winter']);
  assert.deepEqual(on('2027-01-08'), ['winter']);
  assert.deepEqual(on('2027-02-28'), ['winter']);
  assert.deepEqual(on('2027-03-01'), []);
  assert.deepEqual(on('2027-03-19'), []);
  assert.deepEqual(on('2027-03-20'), ['daisy']);
  assert.deepEqual(on('2027-04-16'), ['daisy']);
  assert.deepEqual(on('2027-04-17'), []);
  assert.deepEqual(on('2026-10-24'), []);
  assert.deepEqual(on('2026-10-25'), ['witch']);
  assert.deepEqual(on('2026-10-30'), ['witch']);
  assert.deepEqual(on('2026-10-31'), ['pumpkin', 'witch']);
  assert.deepEqual(on('2026-11-01'), []);
});

test('29 February is winter in a leap year', () => {
  assert.deepEqual(Object.keys(unlockedItems(facts({ today: '2028-02-29', playedDays: ['2028-02-29'] }))), ['winter']);
  assert.deepEqual(Object.keys(unlockedItems(facts({ today: '2028-03-01', playedDays: ['2028-03-01'] }))), []);
});

test('a seasonal piece is kept for good, dated by the first day played in its window', () => {
  const played = ['2025-12-05', '2025-12-31', '2026-01-03', '2026-02-10', '2026-06-01'];
  const earned = unlockedItems(facts({ today: '2026-07-01', playedDays: played }));
  assert.deepEqual(earned, { santa: '2025-12-05', winter: '2025-12-05', party: '2025-12-31' });
  // Playing again next December changes nothing: it was earned last year.
  const again = unlockedItems(facts({ today: '2026-12-02', playedDays: [...played, '2026-12-02'], earned }));
  assert.deepEqual(again, earned);
});

test('a day not yet reached never counts, whatever the clock in the table says', () => {
  assert.deepEqual(unlockedItems(facts({ today: '2026-11-30', playedDays: ['2026-12-01'] })), {});
});

test('a piece once earned is never lost', () => {
  const day1 = unlockedItems(facts({ today: '2026-04-01', crowned: 10 }));
  assert.deepEqual(day1, { pennant: '2026-04-01' });
  const fresh = newlyEarned(day1, {});
  assert.deepEqual(fresh, { pennant: '2026-04-01' });
  // A crown slips: 10 to 9. The pennant stays, with the day it was first earned.
  assert.deepEqual(unlockedItems(facts({ today: '2026-04-09', crowned: 9, earned: fresh })), { pennant: '2026-04-01' });
  // A reset course: no crowns, badges, level or practice left in the data at all.
  const recorded = { pennant: '2026-04-01', laurel: '2026-03-01', mortarboard: '2026-02-01', bowtie: '2026-01-15', santa: '2025-12-24' };
  assert.deepEqual(unlockedItems(facts({ today: '2026-05-01', earned: recorded })), recorded);
  assert.deepEqual(newlyEarned(recorded, recorded), {});
});

test('a recorded piece keeps its first day when its rule is met again', () => {
  const earned = unlockedItems(facts({ today: '2026-06-01', level: 12, crowned: 12, earned: { bowtie: '2026-05-05', pennant: '2026-04-01' } }));
  assert.equal(earned.bowtie, '2026-05-05');
  assert.equal(earned.pennant, '2026-04-01');
  assert.deepEqual(newlyEarned(earned, { bowtie: '2026-05-05', pennant: '2026-04-01' }), {});
});

test('a piece in season today is worn before anything newer', () => {
  // Santa hat from early December, a mortarboard on 20 December.
  const earned: Earned = { santa: '2026-12-01', mortarboard: '2026-12-20', winter: '2026-12-01', ember: '2026-12-15' };
  assert.deepEqual(outfitFor(earned, NO_PICKS, '2026-12-24'), { head: 'santa', neck: 'winter', back: null });
  // Into January the Santa hat is out of season; the winter scarf is still in.
  assert.deepEqual(outfitFor(earned, NO_PICKS, '2027-01-10'), { head: 'mortarboard', neck: 'winter', back: null });
  // In March nothing is in season: the most recently earned piece.
  assert.deepEqual(outfitFor(earned, NO_PICKS, '2027-03-05'), { head: 'mortarboard', neck: 'ember', back: null });
});

test('the party hat shows in its window, and after it only while it is the newest piece', () => {
  const earned: Earned = { santa: '2026-12-01', party: '2026-12-31', mortarboard: '2026-12-20' };
  assert.equal(outfitFor(earned, NO_PICKS, '2026-12-31').head, 'party');
  // Both hats in season on 31 December, the Santa hat the newer: the later-listed party hat wins.
  assert.equal(outfitFor({ party: '2025-12-31', santa: '2026-12-05' }, NO_PICKS, '2026-12-31').head, 'party');
  assert.equal(outfitFor(earned, NO_PICKS, '2027-01-07').head, 'party');
  // Out of its window the party hat is still the most recently earned.
  assert.equal(outfitFor(earned, NO_PICKS, '2027-01-08').head, 'party');
  // A piece earned after it takes over until something comes into season.
  const later: Earned = { ...earned, laurel: '2027-02-02' };
  assert.equal(outfitFor(later, NO_PICKS, '2027-03-19').head, 'laurel');
  assert.equal(outfitFor({ ...later, daisy: '2026-03-25' }, NO_PICKS, '2027-03-20').head, 'daisy');
  // Last year's party hat, earned before the mortarboard, waits for its window.
  const lastYear: Earned = { party: '2026-01-02', mortarboard: '2026-12-20' };
  assert.equal(outfitFor(lastYear, NO_PICKS, '2027-01-08').head, 'mortarboard');
  assert.equal(outfitFor(lastYear, NO_PICKS, '2026-12-31').head, 'party');
});

test('a pick wins over the season, until it is taken off', () => {
  const earned: Earned = { santa: '2026-12-01', mortarboard: '2026-12-20', pumpkin: '2026-10-31' };
  assert.deepEqual(outfitFor(earned, { head: 'mortarboard', neck: null, back: 'none' }, '2026-12-24'), { head: 'mortarboard', neck: null, back: null });
});

test('on the same day the piece listed later is the newest', () => {
  assert.equal(newestIn({ laurel: '2026-12-31', santa: '2026-12-31' }, 'head'), 'santa');
  assert.equal(newestIn({ santa: '2026-12-31', party: '2026-12-31', laurel: '2026-12-31' }, 'head'), 'party');
  assert.equal(newestIn({ bowtie: '2026-12-20', winter: '2026-12-20', ember: '2026-12-20' }, 'neck'), 'winter');
  assert.equal(newestIn({}, 'back'), null);
});

test('a slot taken off stays bare, and a pick not earned or in the wrong slot falls back to the default', () => {
  const earned: Earned = { bowtie: '2026-02-01', cape: '2026-03-01' };
  assert.deepEqual(outfitFor(earned, { head: null, neck: 'none', back: 'none' }, '2026-07-01'), BARE);
  assert.deepEqual(outfitFor(earned, { head: 'witch', neck: 'cape', back: null }, '2026-07-01'), { head: null, neck: 'bowtie', back: 'cape' });
});

test('what is new is what is earned and not yet shown', () => {
  const earned: Earned = { santa: '2026-12-01', winter: '2026-12-01', bowtie: '2026-11-01' };
  assert.deepEqual(unseenItems(earned, ['bowtie']), ['santa', 'winter']);
  assert.deepEqual(unseenItems(earned, ['santa', 'winter', 'bowtie']), []);
});

test("Home's line names one or two pieces and counts more", () => {
  assert.equal(newItemsLine([]), null);
  assert.equal(newItemsLine(['party']), 'Hop has a new party hat.');
  assert.equal(newItemsLine(['santa', 'winter']), 'Hop has a new Santa hat and a winter scarf.');
  assert.equal(newItemsLine(['santa', 'winter', 'bowtie']), 'Hop has 3 new things to wear.');
  for (const item of ITEMS) assertProse(newItemsLine([item.id])!);
});
