import type { PositionMemory } from './mastery.ts';

/* The stats page's arithmetic, on rows the database has already summed: days filled in, rolling
   accuracy, the year's calendar, the deck by stability, and the weakest positions. Pure, so
   tests/stats.test.ts can check it without a database. */

export interface DayRow {
  day: string;
  /** Moves found. */
  moves: number;
  /** Moves found and missed in the sessions that grade them (everything but Learn). */
  found: number;
  missed: number;
}

/** A 'YYYY-MM-DD' day in words, read as that calendar day wherever the code runs. */
export const fmtDay = (day: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { ...opts, timeZone: 'UTC' });

export function shiftDay(day: string, by: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + by);
  return d.toISOString().slice(0, 10);
}

/** The last `n` days up to `today`, oldest first, with a zero row for every day not practised. */
export function fillDays(rows: DayRow[], today: string, n: number): DayRow[] {
  const byDay = new Map(rows.map((r) => [r.day, r]));
  return Array.from({ length: n }, (_, k) => {
    const day = shiftDay(today, k - n + 1);
    return byDay.get(day) ?? { day, moves: 0, found: 0, missed: 0 };
  });
}

export interface AccuracyPoint {
  day: string;
  /** Percent found over the trailing window; null when nothing was graded in it. */
  pct: number | null;
  graded: number;
}

/** Accuracy over the `window` days ending on each day: one day's handful of moves is too noisy to read. */
export function rollingAccuracy(days: DayRow[], window = 7): AccuracyPoint[] {
  return days.map((d, i) => {
    let found = 0;
    let graded = 0;
    for (let k = Math.max(0, i - window + 1); k <= i; k++) {
      found += days[k].found;
      graded += days[k].found + days[k].missed;
    }
    return { day: d.day, pct: graded ? Math.round((found / graded) * 100) : null, graded };
  });
}

export function sumDays(days: DayRow[]) {
  const t = days.reduce((a, d) => ({ moves: a.moves + d.moves, found: a.found + d.found, missed: a.missed + d.missed }), {
    moves: 0,
    found: 0,
    missed: 0,
  });
  const graded = t.found + t.missed;
  return { ...t, active: days.filter((d) => d.moves > 0).length, accuracy: graded ? Math.round((t.found / graded) * 100) : null };
}

/** One day's sessions of one mode, as the database sums them. `lines` counts distinct chapters. */
export interface ModeRow {
  day: string;
  mode: string;
  sessions: number;
  lines: number;
  correct: number;
  wrong: number;
}

/** The day's totals the charts plot. Learn shows the moves, so it counts as found but isn't graded. */
export function dayRows(rows: ModeRow[]): DayRow[] {
  const byDay = new Map<string, DayRow>();
  for (const r of rows) {
    const d = byDay.get(r.day) ?? { day: r.day, moves: 0, found: 0, missed: 0 };
    d.moves += r.correct;
    if (r.mode !== 'learn') {
      d.found += r.correct;
      d.missed += r.wrong;
    }
    byDay.set(r.day, d);
  }
  return [...byDay.values()];
}

export const ACTIVITIES = [
  { id: 'learn', label: 'Lessons' },
  { id: 'practice', label: 'Practice' },
  { id: 'recall', label: 'Recall' },
  { id: 'play', label: 'Play' },
] as const;

export type ActivityId = (typeof ACTIVITIES)[number]['id'];

export interface DayActivity {
  day: string;
  /** Moves found in each kind of activity; together they make the day's `moves`. */
  moves: Record<ActivityId, number>;
  chapters: number;
  drills: number;
  tests: number;
  quizzes: number;
  free: number;
  cards: number;
  remembered: number;
  sparring: number;
  rush: number;
}

export function emptyActivity(day: string): DayActivity {
  return {
    day,
    moves: { learn: 0, practice: 0, recall: 0, play: 0 },
    chapters: 0,
    drills: 0,
    tests: 0,
    quizzes: 0,
    free: 0,
    cards: 0,
    remembered: 0,
    sparring: 0,
    rush: 0,
  };
}

/** Recall saves as `review`; the chapter's Test step saves as `recall`. */
const KIND: Record<string, ActivityId> = {
  learn: 'learn',
  drill: 'practice',
  recall: 'practice',
  quiz: 'practice',
  free: 'practice',
  games: 'practice',
  review: 'recall',
  spar: 'play',
  rush: 'play',
};

/** What the learner did each day, by kind, from the per-mode rows. */
export function dayActivity(rows: ModeRow[]): DayActivity[] {
  const byDay = new Map<string, DayActivity>();
  for (const r of rows) {
    const kind = KIND[r.mode];
    if (!kind) continue;
    const a = byDay.get(r.day) ?? emptyActivity(r.day);
    a.moves[kind] += r.correct;
    if (r.mode === 'learn') a.chapters += r.lines;
    else if (r.mode === 'drill') a.drills += r.sessions;
    else if (r.mode === 'recall') a.tests += r.sessions;
    else if (r.mode === 'quiz') a.quizzes += r.sessions;
    else if (r.mode === 'free' || r.mode === 'games') a.free += r.sessions;
    else if (r.mode === 'review') {
      a.cards += r.correct + r.wrong;
      a.remembered += r.correct;
    } else if (r.mode === 'spar') a.sparring += r.sessions;
    else a.rush += r.sessions;
    byDay.set(r.day, a);
  }
  return [...byDay.values()];
}

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export interface ActivityLine {
  id: ActivityId;
  label: string;
  detail: string;
  moves: number;
}

/** A sentence per kind of activity the learner did, in the fixed order of `ACTIVITIES`. */
export function activityLines(a: DayActivity): ActivityLine[] {
  const detail: Record<ActivityId, string[]> = {
    learn: a.chapters ? [count(a.chapters, 'chapter')] : [],
    practice: [
      a.drills ? count(a.drills, 'drill') : '',
      a.tests ? count(a.tests, 'test') : '',
      a.quizzes ? count(a.quizzes, 'quiz', 'quizzes') : '',
      a.free ? count(a.free, 'free practice game') : '',
    ],
    recall: a.cards ? [`${count(a.cards, 'card')}, ${a.remembered} remembered`] : [],
    play: [a.sparring ? count(a.sparring, 'sparring game') : '', a.rush ? count(a.rush, 'Rush run') : ''],
  };
  return ACTIVITIES.flatMap(({ id, label }) => {
    const parts = detail[id].filter(Boolean);
    return parts.length ? [{ id, label, detail: parts.join(' · '), moves: a.moves[id] }] : [];
  });
}

/** How full a day was against the busiest day shown, 0 (nothing) to 4 (the top quarter). */
export function dayLevel(moves: number, busiest: number) {
  if (moves <= 0) return 0;
  return Math.min(4, Math.ceil((moves / busiest) * 4));
}

export interface CalendarDay {
  day: string;
  moves: number;
  level: number;
  future: boolean;
}

/**
 * The year as columns of weeks, Monday first, ending with the week that holds `today`, each day
 * levelled against the busiest. Days after today are kept so the last column is a whole week, and
 * marked as future.
 */
export function calendar(rows: { day: string; moves: number }[], today: string, weeks = 53): CalendarDay[][] {
  const byDay = new Map(rows.map((r) => [r.day, r.moves]));
  const weekday = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7;
  const firstMonday = shiftDay(today, -weekday - (weeks - 1) * 7);
  const busiest = Math.max(0, ...rows.filter((r) => r.day >= firstMonday).map((r) => r.moves));
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = shiftDay(firstMonday, w * 7 + d);
      const moves = byDay.get(day) ?? 0;
      return { day, moves, level: dayLevel(moves, busiest), future: day > today };
    }),
  );
}

/** The longest run of consecutive practised days. */
export function longestStreak(days: string[]) {
  const sorted = [...new Set(days)].sort();
  let best = 0;
  let run = 0;
  let prev = '';
  for (const d of sorted) {
    run = prev && shiftDay(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

export interface CardRow {
  reps: number;
  stability: number;
}

export const STABILITY_BUCKETS = [
  { id: 'new', label: 'Not yet recalled', level: 'new' },
  { id: 'days', label: 'Under 3 days', level: 'learning' },
  { id: 'week', label: '3 to 7 days', level: 'learning' },
  { id: 'weeks', label: '1 to 3 weeks', level: 'familiar' },
  { id: 'months', label: '3 weeks to 3 months', level: 'mastered' },
  { id: 'long', label: 'Over 3 months', level: 'mastered' },
] as const;

export type BucketId = (typeof STABILITY_BUCKETS)[number]['id'];

/** Which bucket a card's stability (days until recall falls to 90%) puts it in. */
export function bucketOf(c: CardRow): BucketId {
  if (c.reps === 0) return 'new';
  if (c.stability < 3) return 'days';
  if (c.stability < 7) return 'week';
  if (c.stability < 21) return 'weeks';
  if (c.stability < 90) return 'months';
  return 'long';
}

/** Cards per bucket; a row can stand for `n` cards at once. */
export function stabilityCounts(cards: (CardRow & { n?: number })[]) {
  const counts = Object.fromEntries(STABILITY_BUCKETS.map((b) => [b.id, 0])) as Record<BucketId, number>;
  for (const c of cards) counts[bucketOf(c)] += c.n ?? 1;
  return STABILITY_BUCKETS.map((b) => ({ ...b, n: counts[b.id] }));
}

/** Cards due on each of the next `days` days, from counts by day offset; overdue ones count today. */
export function fillForecast(rows: { offset: number; n: number }[], days = 7) {
  const out = Array.from({ length: days }, () => 0);
  for (const r of rows) {
    const k = Math.max(0, r.offset);
    if (k < days) out[k] += r.n;
  }
  return out;
}

export interface WeakCandidate {
  openingId: string;
  key: string;
  memory: PositionMemory;
  lapses: number;
}

/**
 * How badly a position needs work, 0–1: how likely it is to be forgotten now, and how often it
 * has been missed. Only positions with some evidence count: a card never answered isn't weak.
 */
export function weakness(c: Pick<WeakCandidate, 'memory' | 'lapses'>) {
  const { odds, misses, hits } = c.memory;
  if (odds === null && !misses) return null;
  const forget = odds === null ? 0.5 : 1 - odds / 100;
  const missRate = misses + hits ? misses / (misses + hits) : 0;
  return 0.6 * forget + 0.4 * missRate + Math.min(c.lapses, 5) * 0.01;
}

/** The `n` weakest positions, worst first, each asked once even if two courses share it. */
export function weakest<T extends WeakCandidate>(candidates: T[], n = 10): (T & { score: number })[] {
  const scored = candidates
    .map((c) => ({ ...c, score: weakness(c) }))
    .filter((c): c is T & { score: number } => c.score !== null && c.score > 0.1);
  scored.sort((a, b) => b.score - a.score || b.memory.misses - a.memory.misses);
  const seen = new Set<string>();
  return scored.filter((c) => (seen.has(c.key) ? false : (seen.add(c.key), true))).slice(0, n);
}
