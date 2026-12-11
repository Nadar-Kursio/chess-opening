import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayBounds, dayName, dayOffset, dayStart, dueByDay, nextDue } from '../src/lib/dueDays.ts';

const END = new Date('2026-11-26T00:00:00Z');
const at = (iso: string) => new Date(iso);

test('overdue and due today share today; tomorrow starts the instant today ends', () => {
  assert.equal(dayOffset(at('2026-11-20T09:00:00Z'), END), 0);
  assert.equal(dayOffset(at('2026-11-25T23:59:59Z'), END), 0);
  assert.equal(dayOffset(END, END), 1);
  assert.equal(dayOffset(at('2026-11-26T23:59:59Z'), END), 1);
  assert.equal(dayOffset(at('2026-11-27T00:00:00Z'), END), 2);
});

test('each day is split by course, the largest share first, and days past the window are left out', () => {
  const days = dueByDay(
    [
      { openingId: 'sicilian', due: at('2026-11-27T10:00:00Z') },
      { openingId: 'london', due: at('2026-11-27T11:00:00Z') },
      { openingId: 'london', due: at('2026-11-27T12:00:00Z') },
      { openingId: 'london', due: at('2026-11-01T12:00:00Z') },
      { openingId: 'london', due: at('2026-12-20T12:00:00Z') },
    ],
    END,
    7,
  );
  assert.equal(days.length, 7);
  assert.deepEqual(days[0], { offset: 0, total: 1, courses: [{ id: 'london', n: 1 }] });
  assert.deepEqual(days[2].courses, [
    { id: 'london', n: 2 },
    { id: 'sicilian', n: 1 },
  ]);
  assert.equal(days.reduce((n, d) => n + d.total, 0), 4);
});

test('the next review skips today and looks past the week', () => {
  assert.equal(nextDue([{ openingId: 'london', due: at('2026-11-25T10:00:00Z') }], END), null);
  assert.deepEqual(
    nextDue(
      [
        { openingId: 'london', due: at('2026-11-25T10:00:00Z') },
        { openingId: 'london', due: at('2026-12-12T10:00:00Z') },
        { openingId: 'sicilian', due: at('2026-12-12T18:00:00Z') },
        { openingId: 'sicilian', due: at('2026-12-15T18:00:00Z') },
      ],
      END,
    ),
    { offset: 17, n: 2 },
  );
});

test('days read as words: today, tomorrow, a weekday, then a date', () => {
  const now = at('2026-11-26T12:00:00Z');
  assert.deepEqual(dayName(0, 'UTC', now), { short: 'Today', phrase: 'today' });
  assert.deepEqual(dayName(1, 'UTC', now), { short: 'Fri', phrase: 'tomorrow' });
  assert.deepEqual(dayName(3, 'UTC', now), { short: 'Sun', phrase: 'on Sunday' });
  assert.equal(dayName(16, 'UTC', now).phrase, 'on 12 Dec');
});

test('a learner’s day starts at their midnight and ends at the next, on the days the clocks change too', () => {
  const bounds = (tz: string, iso: string) => {
    const { start, end } = dayBounds(tz, new Date(iso));
    return [start.toISOString(), end.toISOString()];
  };
  assert.deepEqual(bounds('UTC', '2026-12-11T15:00:00Z'), ['2026-12-11T00:00:00.000Z', '2026-12-12T00:00:00.000Z']);
  assert.deepEqual(bounds('Europe/Berlin', '2026-12-11T15:00:00Z'), ['2026-12-10T23:00:00.000Z', '2026-12-11T23:00:00.000Z']);
  // Autumn: the clocks go back at 03:00, so the day is 25 hours and starts at summer time's midnight, before and after the change.
  assert.deepEqual(bounds('Europe/Berlin', '2026-10-24T22:30:00Z'), ['2026-10-24T22:00:00.000Z', '2026-10-25T23:00:00.000Z']);
  assert.deepEqual(bounds('Europe/Berlin', '2026-10-25T08:00:00Z'), ['2026-10-24T22:00:00.000Z', '2026-10-25T23:00:00.000Z']);
  // Spring: the clocks go forward at 02:00, so the day is 23 hours.
  assert.deepEqual(bounds('Europe/Berlin', '2026-03-28T23:30:00Z'), ['2026-03-28T23:00:00.000Z', '2026-03-29T22:00:00.000Z']);
  assert.deepEqual(bounds('Europe/Berlin', '2026-03-29T08:00:00Z'), ['2026-03-28T23:00:00.000Z', '2026-03-29T22:00:00.000Z']);
  assert.deepEqual(bounds('America/New_York', '2026-11-01T12:00:00Z'), ['2026-11-01T04:00:00.000Z', '2026-11-02T05:00:00.000Z']);
  assert.equal(dayStart('2026-03-08', 'America/New_York').toISOString(), '2026-03-08T05:00:00.000Z');
});
