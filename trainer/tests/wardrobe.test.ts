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
    seen: {},
    ...rest,
  };
};
const NO_PICKS: Picks = { head: null, neck: null, back: null };
const earnedIds = (f: WardrobeFacts) => Object.keys(unlockedItems(f)).sort();

test('a new learner has nothing to wear', () => {
  assert.deepEqual(unlockedItems(facts()), {});
  assert.deepEqual(outfitFor({}, NO_PICKS), BARE);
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

test('a seasonal piece is kept for good, dated by the last day played in its window', () => {
  const played = ['2025-12-05', '2025-12-31', '2026-01-03', '2026-02-10', '2026-06-01'];
  const earned = unlockedItems(facts({ today: '2026-07-01', playedDays: played }));
  assert.deepEqual(earned, { santa: '2025-12-31', winter: '2026-02-10', party: '2026-01-03' });
  // Over the year's turn: December 2026 earns the Santa hat again, newer than last year's.
  const again = unlockedItems(facts({ today: '2026-12-02', playedDays: [...played, '2026-12-02'] }));
  assert.equal(again.santa, '2026-12-02');
  assert.equal(again.winter, '2026-12-02');
  assert.equal(again.party, '2026-01-03');
});

test('a day not yet reached never counts, whatever the clock in the table says', () => {
  assert.deepEqual(unlockedItems(facts({ today: '2026-11-30', playedDays: ['2026-12-01'] })), {});
});

test('a piece once shown stays earned after its reason goes', () => {
  const seen: Earned = { pennant: '2026-04-01', laurel: '2026-03-01', mortarboard: '2026-02-01' };
  const earned = unlockedItems(facts({ crowned: 3, seen }));
  assert.deepEqual(earned, seen);
  // ...and keeps the day it was first seen while the reason still holds.
  assert.equal(unlockedItems(facts({ crowned: 12, seen })).pennant, '2026-04-01');
  assert.equal(unlockedItems(facts({ level: 12, seen: { bowtie: '2026-05-05' } })).bowtie, '2026-05-05');
});

test('he wears the newest piece in each slot until the learner picks', () => {
  const earned: Earned = { laurel: '2026-03-01', mortarboard: '2026-05-01', santa: '2025-12-24', ember: '2026-04-04', pennant: '2026-01-01' };
  assert.deepEqual(outfitFor(earned, NO_PICKS), { head: 'mortarboard', neck: 'ember', back: 'pennant' });
  assert.deepEqual(outfitFor(earned, { head: 'santa', neck: null, back: null }), { head: 'santa', neck: 'ember', back: 'pennant' });
});

test('on the same day a seasonal piece wins, and the later of two seasonal ones', () => {
  assert.equal(newestIn({ laurel: '2026-12-31', santa: '2026-12-31' }, 'head'), 'santa');
  assert.equal(newestIn({ santa: '2026-12-31', party: '2026-12-31', laurel: '2026-12-31' }, 'head'), 'party');
  assert.equal(newestIn({ bowtie: '2026-12-20', winter: '2026-12-20', ember: '2026-12-20' }, 'neck'), 'winter');
  assert.equal(newestIn({}, 'back'), null);
});

test('a slot taken off stays bare, and a pick not earned or in the wrong slot falls back to the newest', () => {
  const earned: Earned = { bowtie: '2026-02-01', cape: '2026-03-01' };
  assert.deepEqual(outfitFor(earned, { head: null, neck: 'none', back: 'none' }), BARE);
  assert.deepEqual(outfitFor(earned, { head: 'witch', neck: 'cape', back: null }), { head: null, neck: 'bowtie', back: 'cape' });
});

test('what is new is what is earned and not yet shown', () => {
  const earned: Earned = { santa: '2026-12-01', winter: '2026-12-01', bowtie: '2026-11-01' };
  assert.deepEqual(unseenItems(earned, { bowtie: '2026-11-02' }), ['santa', 'winter']);
  assert.deepEqual(unseenItems(earned, earned), []);
});

test("Home's line names one or two pieces and counts more", () => {
  assert.equal(newItemsLine([]), null);
  assert.equal(newItemsLine(['party']), 'Hop has a new party hat.');
  assert.equal(newItemsLine(['santa', 'winter']), 'Hop has a new Santa hat and a winter scarf.');
  assert.equal(newItemsLine(['santa', 'winter', 'bowtie']), 'Hop has 3 new things to wear.');
  for (const item of ITEMS) assertProse(newItemsLine([item.id])!);
});
