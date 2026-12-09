import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isListed } from '../src/lib/admin/allowlist.ts';
import {
  activeByDay,
  activeIn,
  cohorts,
  courseReach,
  crownCounts,
  currentStreak,
  dailyActives,
  funnel,
  growthAccounting,
  learnerStanding,
  lifecycle,
  modeUse,
  powerCurve,
  quickRatio,
  stickiness,
  weekOf,
  weeklySignups,
  type ActiveRow,
  type Learner,
} from '../src/lib/admin/metrics.ts';

const row = (userId: string, day: string, mode = 'drill', sessions = 1, moves = 5): ActiveRow => ({ userId, day, mode, sessions, moves });
// 2026-12-09 is a Wednesday; its week starts Monday 2026-12-07.
const today = '2026-12-09';

test('the admin list admits only the exact ids it lists, and nobody when unset', () => {
  assert.equal(isListed('T75TNv8L', ' abc , T75TNv8L'), true);
  assert.equal(isListed('t75tnv8l', 'T75TNv8L'), false, 'ids are case-sensitive');
  assert.equal(isListed('T75TNv8', 'T75TNv8L'), false);
  assert.equal(isListed('T75TNv8L', undefined), false);
  assert.equal(isListed('', ''), false);
  assert.equal(isListed('', ' , '), false);
});

test('weeks start on Monday', () => {
  assert.equal(weekOf('2026-12-07'), '2026-12-07');
  assert.equal(weekOf('2026-12-09'), '2026-12-07');
  assert.equal(weekOf('2026-12-13'), '2026-12-07');
  assert.equal(weekOf('2026-12-14'), '2026-12-14');
});

test('actives count distinct learners in a window, and stickiness is the average day over the month', () => {
  const byDay = activeByDay([row('a', today), row('a', today, 'review', 0, 0), row('b', '2026-12-08'), row('c', '2026-11-01')]);
  assert.equal(byDay.get(today)!.size, 1);
  assert.equal(activeIn(byDay, today, 7).size, 2);
  assert.equal(activeIn(byDay, today, 1).size, 1);
  // Two active in the 28 days, on two learner-days: 2 / 28 / 2.
  assert.equal(stickiness(byDay, today), 2 / 28 / 2);
  assert.equal(stickiness(new Map(), today), null);
  assert.deepEqual(dailyActives(byDay, today, 2), [
    { day: '2026-12-08', value: 1 },
    { day: today, value: 1 },
  ]);
});

test('growth accounting splits each week into new, stayed, came back and stopped', () => {
  const rows = [
    row('old', '2026-11-23'), // two weeks back
    row('kept', '2026-11-30'),
    row('kept', '2026-12-08'),
    row('gone', '2026-12-01'),
    row('old', '2026-12-09'),
    row('new', '2026-12-09'),
  ];
  const first = new Map([
    ['old', '2026-11-23'],
    ['kept', '2026-11-30'],
    ['gone', '2026-12-01'],
    ['new', '2026-12-09'],
  ]);
  const [lastWeek, thisWeek] = growthAccounting(rows, first, today, 2);
  assert.deepEqual(lastWeek, { week: '2026-11-30', active: 2, fresh: 2, retained: 0, resurrected: 0, churned: 1 });
  assert.deepEqual(thisWeek, { week: '2026-12-07', active: 3, fresh: 1, retained: 1, resurrected: 1, churned: 1 });
  // Every active learner is exactly one of new, stayed or came back.
  for (const w of [lastWeek, thisWeek]) assert.equal(w.fresh + w.retained + w.resurrected, w.active);
  assert.equal(quickRatio(thisWeek), 2);
  assert.equal(quickRatio({ ...thisWeek, churned: 0 }), null);
});

test('a learner first active before the rows read, or with no first day known, is never counted new', () => {
  const [week] = growthAccounting([row('veteran', today), row('unknown', today)], new Map([['veteran', '2025-01-01']]), today, 1);
  assert.deepEqual([week.fresh, week.resurrected], [0, 2]);
});

const learner = (id: string, joined: string, extra: Partial<Learner> = {}): Learner => ({
  id,
  joined,
  firstActive: null,
  lastActive: null,
  activeDays: 0,
  hasLearned: false,
  hasRecalled: false,
  hasLinkedGames: false,
  ...extra,
});

test('cohorts share each signup week active week by week, up to this week only', () => {
  const people = [learner('a', '2026-11-30'), learner('b', '2026-12-01'), learner('c', '2026-12-08')];
  const rows = [row('a', '2026-11-30'), row('a', '2026-12-09'), row('b', '2026-12-02'), row('c', '2026-12-08')];
  const [last, now] = cohorts(people, rows, today, 2);
  assert.deepEqual(last, { week: '2026-11-30', size: 2, weeks: [1, 0.5] });
  assert.deepEqual(now, { week: '2026-12-07', size: 1, weeks: [1] });
  const [empty] = cohorts([], [], today, 1);
  assert.deepEqual(empty, { week: '2026-12-07', size: 0, weeks: [0] });
});

test('signups count by week with the empty weeks filled in', () => {
  const counts = weeklySignups([learner('a', '2026-11-24'), learner('b', '2026-12-08'), learner('c', today)], today, 3);
  assert.deepEqual(counts, [
    { day: '2026-11-23', value: 1 },
    { day: '2026-11-30', value: 0 },
    { day: '2026-12-07', value: 2 },
  ]);
});

test('the funnel counts everyone at each step', () => {
  const steps = funnel([
    learner('a', today, { firstActive: today, activeDays: 3, hasLearned: true, hasRecalled: true }),
    learner('b', today, { firstActive: today, activeDays: 1, hasLearned: true }),
    learner('c', today),
  ]);
  assert.deepEqual(
    steps.map((s) => s.value),
    [3, 2, 2, 1, 1, 0],
  );
});

test('lifecycle reads new, active, at risk, lapsed and never', () => {
  assert.equal(lifecycle({ joined: '2026-12-03', lastActive: null }, today), 'new');
  assert.equal(lifecycle({ joined: '2026-12-05', lastActive: today }, today), 'new', 'new wins over active in the first week');
  assert.equal(lifecycle({ joined: '2026-12-02', lastActive: null }, today), 'never');
  assert.equal(lifecycle({ joined: '2026-10-01', lastActive: '2026-12-03' }, today), 'active');
  assert.equal(lifecycle({ joined: '2026-10-01', lastActive: '2026-12-02' }, today), 'at-risk');
  assert.equal(lifecycle({ joined: '2026-10-01', lastActive: '2026-11-12' }, today), 'at-risk');
  assert.equal(lifecycle({ joined: '2026-10-01', lastActive: '2026-11-11' }, today), 'lapsed');
});

test('mode use counts learners, sessions and moves per mode, most learners first', () => {
  const use = modeUse([row('a', today, 'learn', 2, 10), row('b', today, 'learn', 1, 3), row('a', today, 'review', 0, 0)]);
  assert.deepEqual(use, [
    { mode: 'learn', label: 'Learn', users: 2, sessions: 3, moves: 13 },
    { mode: 'review', label: 'Recall', users: 1, sessions: 0, moves: 0 },
  ]);
});

test('the power curve buckets learners by days active, and streaks run to today or yesterday', () => {
  const byDay = activeByDay([row('a', today), row('a', '2026-12-08'), row('b', today)]);
  const curve = powerCurve(byDay, today, 7);
  assert.deepEqual(curve.slice(0, 3), [{ days: 1, users: 1 }, { days: 2, users: 1 }, { days: 3, users: 0 }]);
  assert.equal(currentStreak(new Set([today, '2026-12-08', '2026-12-06']), today), 2);
  assert.equal(currentStreak(new Set(['2026-12-08', '2026-12-07']), today), 2);
  assert.equal(currentStreak(new Set(['2026-12-07']), today), 0);
});

test('each learner gets a state, active days in the last 28 and a streak', () => {
  const rows = [row('a', today), row('a', '2026-12-08'), row('a', '2026-11-11'), row('a', '2026-11-12')];
  const [a] = learnerStanding([{ id: 'a', joined: '2026-10-01', lastActive: today }], rows, today);
  // 11-12 is the first of the 28 days; 11-11 falls outside.
  assert.deepEqual([a.state, a.days28, a.streak], ['active', 3, 2]);
});

test('course reach counts learners, finishers and each chapter, ignoring chapters no longer in the course', () => {
  const reach = courseReach(
    ['one', 'two'],
    [
      { userId: 'a', slug: 'one' },
      { userId: 'a', slug: 'two' },
      { userId: 'b', slug: 'one' },
      { userId: 'c', slug: 'retired' },
    ],
  );
  assert.deepEqual(reach, { learners: 2, finished: 1, chapters: [2, 1] });
});

test('crowns are counted by level within one course only', () => {
  const counts = crownCounts({ 'london/main': 3, 'london/qgd': 1, 'londonb/main': 2 }, 'london');
  assert.deepEqual(counts, { 0: 0, 1: 1, 2: 0, 3: 1 });
});
