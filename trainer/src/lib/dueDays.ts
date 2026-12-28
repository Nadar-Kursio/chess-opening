/* When the learner's cards come back, by learner day and course: the Recall page's week ahead and
   its "next" line. Pure, so tests/dueDays.test.ts can pin the day boundaries. */

const DAY_MS = 86_400_000;

const DAY = new Map<string, Intl.DateTimeFormat>();

/** The learner's date at `at`, YYYY-MM-DD in their timezone. */
export function dayIn(tz: string, at = new Date()) {
  let fmt = DAY.get(tz);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    DAY.set(tz, fmt);
  }
  return fmt.format(at);
}

/** Learner days from `from` to `to`, both YYYY-MM-DD. */
export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

const CLOCK = new Map<string, Intl.DateTimeFormat>();

/** How far `tz`'s clock is ahead of UTC at the instant `t`, in milliseconds. */
function offsetAt(tz: string, t: number) {
  let fmt = CLOCK.get(tz);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' });
    CLOCK.set(tz, fmt);
  }
  const p = Object.fromEntries(fmt.formatToParts(t).map((x) => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(t / 1000) * 1000;
}

/** The instant the learner's day `day` (YYYY-MM-DD) begins: midnight in `tz`, right on the days the clocks change. */
export function dayStart(day: string, tz: string) {
  const midnight = Date.parse(`${day}T00:00:00Z`);
  // The offset at a first guess, then at the instant it gives: on a day the clocks change the two differ.
  const guess = midnight - offsetAt(tz, midnight);
  return new Date(midnight - offsetAt(tz, guess));
}

/** The learner's day at `now`: when it began and when it ends, the next day's midnight. */
export function dayBounds(tz: string, now = new Date()) {
  const today = dayIn(tz, now);
  const next = new Date(Date.parse(`${today}T12:00:00Z`) + DAY_MS).toISOString().slice(0, 10);
  return { start: dayStart(today, tz), end: dayStart(next, tz) };
}

export interface DueCard {
  openingId: string;
  due: Date;
}

export interface DueDay {
  /** Learner days from today; today holds everything overdue as well. */
  offset: number;
  total: number;
  /** Largest share first. */
  courses: { id: string; n: number }[];
}

/** The learner day a card falls due on, counted from today; `end` is the instant today ends. */
export function dayOffset(due: Date, end: Date) {
  return due < end ? 0 : Math.floor((due.getTime() - end.getTime()) / DAY_MS) + 1;
}

export function dueByDay(cards: DueCard[], end: Date, days = 7): DueDay[] {
  const counts = Array.from({ length: days }, () => new Map<string, number>());
  for (const c of cards) {
    const k = dayOffset(c.due, end);
    if (k < days) counts[k].set(c.openingId, (counts[k].get(c.openingId) ?? 0) + 1);
  }
  return counts.map((byCourse, offset) => {
    const courses = [...byCourse].map(([id, n]) => ({ id, n })).sort((a, b) => b.n - a.n);
    return { offset, total: courses.reduce((s, c) => s + c.n, 0), courses };
  });
}

/** The first day after today with anything due, however far off, and how much comes back then. */
export function nextDue(cards: DueCard[], end: Date) {
  let offset = Infinity;
  let n = 0;
  for (const c of cards) {
    const k = dayOffset(c.due, end);
    if (k === 0 || k > offset) continue;
    if (k < offset) {
      offset = k;
      n = 0;
    }
    n++;
  }
  return n ? { offset, n } : null;
}

/**
 * A day ahead, as a column label ("Today", "Thu") and inside a sentence ("tomorrow", "on Thursday",
 * "on 12 Dec").
 */
export function dayName(offset: number, tz: string, now = new Date()) {
  const at = new Date(now.getTime() + offset * DAY_MS);
  const fmt = (o: Intl.DateTimeFormatOptions) => at.toLocaleDateString('en-GB', { ...o, timeZone: tz });
  if (offset === 0) return { short: 'Today', phrase: 'today' };
  if (offset === 1) return { short: fmt({ weekday: 'short' }), phrase: 'tomorrow' };
  return { short: fmt({ weekday: 'short' }), phrase: `on ${offset < 7 ? fmt({ weekday: 'long' }) : fmt({ day: 'numeric', month: 'short' })}` };
}
