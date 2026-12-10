import type { CrownLevel } from '../crowns.ts';
import { shiftDay } from '../stats.ts';

/* The admin pages' arithmetic, on rows data.ts has already reduced. Pure, so tests/admin.test.ts
   pins every definition without a database. */

/** "The last 28 days", wherever the admin pages say it: four whole weeks, so weekdays even out. */
export const MONTH_DAYS = 28;
/** Days the activity charts show. */
export const DAYS_SHOWN = 90;
/** Days of activity read for streaks: a longer streak shows as this. */
export const STREAK_DAYS = 366;

/** One learner's sessions of one mode on one UTC day. */
export interface ActiveRow {
  userId: string;
  day: string;
  mode: string;
  sessions: number;
  /** Moves found. */
  moves: number;
}

export interface Learner {
  id: string;
  /** The UTC day the account was made. */
  joined: string;
  firstActive: string | null;
  lastActive: string | null;
  /** Distinct days active, all time. */
  activeDays: number;
  hasLearned: boolean;
  hasRecalled: boolean;
  hasLinkedGames: boolean;
}

/** A count to chart, named as its tooltip and table say it. */
export interface Point {
  label: string;
  value: number;
}

/** What each stored mode is called in the app. `recall` is a chapter's Test step; Recall rounds save as `review`. */
const MODE_LABEL: Record<string, string> = {
  learn: 'Learn',
  drill: 'Drill',
  recall: 'Test',
  quiz: 'Quiz',
  review: 'Recall',
  free: 'Free practice',
  games: 'Games practice',
  rush: 'Rush',
  spar: 'Sparring',
};

export const modeLabel = (mode: string) => MODE_LABEL[mode] ?? mode;

function addTo<K, V>(map: Map<K, Set<V>>, key: K, value: V) {
  let set = map.get(key);
  if (!set) map.set(key, (set = new Set()));
  set.add(value);
}

/** The Monday a day's week starts on. */
export function weekOf(day: string) {
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  return shiftDay(day, -((weekday + 6) % 7));
}

/** The first of the 28 days up to and including `today`. */
export const monthStart = (today: string) => shiftDay(today, 1 - MONTH_DAYS);

/** The last `n` days up to and including `today`, oldest first. */
function lastDays(today: string, n: number) {
  return Array.from({ length: n }, (_, k) => shiftDay(today, k - n + 1));
}

/** The Mondays of the last `n` weeks, oldest first, this week's last. */
function lastWeeks(today: string, n: number) {
  const thisWeek = weekOf(today);
  return Array.from({ length: n }, (_, k) => shiftDay(thisWeek, (k - n + 1) * 7));
}

/** The learners active on each day. */
export function activeByDay(rows: ActiveRow[]) {
  const usersByDay = new Map<string, Set<string>>();
  for (const r of rows) addTo(usersByDay, r.day, r.userId);
  return usersByDay;
}

/** Distinct learners active in the `days` days up to and including `today`. */
export function activeIn(byDay: Map<string, Set<string>>, today: string, days: number) {
  const users = new Set<string>();
  for (const day of lastDays(today, days)) for (const u of byDay.get(day) ?? []) users.add(u);
  return users;
}

/** Active learners each day for the last `n` days, oldest first. */
export function dailyActives(byDay: Map<string, Set<string>>, today: string, n: number) {
  return lastDays(today, n).map((day) => ({ day, value: byDay.get(day)?.size ?? 0 }));
}

/** Moves found each day for the last `n` days, oldest first. */
export function dailyMoves(rows: ActiveRow[], today: string, n: number) {
  const movesByDay = new Map<string, number>();
  for (const r of rows) movesByDay.set(r.day, (movesByDay.get(r.day) ?? 0) + r.moves);
  return lastDays(today, n).map((day) => ({ day, value: movesByDay.get(day) ?? 0 }));
}

/**
 * DAU/MAU: the average day's actives over the last 28 days, as a share of everyone active in them.
 * Null with nobody active, since 0% would read as a verdict on an empty month.
 */
export function stickiness(byDay: Map<string, Set<string>>, today: string) {
  const month = activeIn(byDay, today, MONTH_DAYS).size;
  if (!month) return null;
  const days = dailyActives(byDay, today, MONTH_DAYS);
  return days.reduce((n, d) => n + d.value, 0) / days.length / month;
}

/** Signups each week for the last `n` weeks, oldest first; the last week is the one in progress. */
export function weeklySignups(learners: Pick<Learner, 'joined'>[], today: string, n: number) {
  const signupsByWeek = new Map<string, number>();
  for (const l of learners) signupsByWeek.set(weekOf(l.joined), (signupsByWeek.get(weekOf(l.joined)) ?? 0) + 1);
  return lastWeeks(today, n).map((day) => ({ day, value: signupsByWeek.get(day) ?? 0 }));
}

export interface GrowthWeek {
  week: string;
  active: number;
  /** Active for the first time ever. */
  fresh: number;
  /** Active this week and last. */
  retained: number;
  /** Back after a week or more away. */
  resurrected: number;
  /** Active last week, not this one. */
  churned: number;
}

/**
 * Growth accounting by week, the last `n` weeks oldest first: everyone active in a week is new,
 * retained from the week before, or resurrected; everyone active the week before and not this one
 * churned. `firstActive` must be each learner's first day ever, not the first day in `rows`.
 */
export function growthAccounting(rows: ActiveRow[], firstActive: Map<string, string>, today: string, n: number): GrowthWeek[] {
  const usersByWeek = new Map<string, Set<string>>();
  for (const r of rows) addTo(usersByWeek, weekOf(r.day), r.userId);
  return lastWeeks(today, n).map((week) => {
    const now = usersByWeek.get(week) ?? new Set<string>();
    const before = usersByWeek.get(shiftDay(week, -7)) ?? new Set<string>();
    let fresh = 0;
    let retained = 0;
    for (const u of now) {
      const first = firstActive.get(u);
      if (first && weekOf(first) === week) fresh++;
      else if (before.has(u)) retained++;
    }
    let churned = 0;
    for (const u of before) if (!now.has(u)) churned++;
    return { week, active: now.size, fresh, retained, resurrected: now.size - fresh - retained, churned };
  });
}

/** Learners gained (new and come back) for each one who stopped: above 1 the active base grows. Null when nobody stopped. */
export const quickRatio = (g: GrowthWeek) => (g.churned ? (g.fresh + g.resurrected) / g.churned : null);

export interface Cohort {
  week: string;
  size: number;
  /** Share of the cohort active in each week since it joined, week 0 first; up to this week only. */
  weeks: number[];
}

/** Weekly signup cohorts, the last `n` oldest first, each with its share active week by week. */
export function cohorts(learners: Pick<Learner, 'id' | 'joined'>[], rows: ActiveRow[], today: string, n: number): Cohort[] {
  const weeksByUser = new Map<string, Set<string>>();
  for (const r of rows) addTo(weeksByUser, r.userId, weekOf(r.day));
  return lastWeeks(today, n).map((week, k) => {
    const members = learners.filter((l) => weekOf(l.joined) === week);
    const weeks = Array.from({ length: n - k }, (_, w) => {
      const at = shiftDay(week, w * 7);
      const active = members.filter((m) => weeksByUser.get(m.id)?.has(at)).length;
      return members.length ? active / members.length : 0;
    });
    return { week, size: members.length, weeks };
  });
}

/** How far learners have come: each step counts everyone who has done it, whatever they did before. */
export function funnel(learners: Learner[]): Point[] {
  const steps = [
    { label: 'Signed up', test: () => true },
    { label: 'Practised once', test: (l: Learner) => !!l.firstActive },
    { label: 'Learned a chapter', test: (l: Learner) => l.hasLearned },
    { label: 'Came back on a second day', test: (l: Learner) => l.activeDays >= 2 },
    { label: 'Answered Recall', test: (l: Learner) => l.hasRecalled },
    { label: 'Linked a games account', test: (l: Learner) => l.hasLinkedGames },
  ];
  return steps.map((s) => ({ label: s.label, value: learners.filter(s.test).length }));
}

export interface ModeUse {
  mode: string;
  label: string;
  /** Learners who used it. */
  users: number;
  sessions: number;
  moves: number;
}

/** Each mode's use over the rows, most-used first by learners. */
export function modeUse(rows: ActiveRow[]): ModeUse[] {
  const byMode = new Map<string, { users: Set<string>; sessions: number; moves: number }>();
  for (const r of rows) {
    const m = byMode.get(r.mode) ?? { users: new Set<string>(), sessions: 0, moves: 0 };
    m.users.add(r.userId);
    m.sessions += r.sessions;
    m.moves += r.moves;
    byMode.set(r.mode, m);
  }
  return [...byMode]
    .map(([mode, m]) => ({ mode, label: modeLabel(mode), users: m.users.size, sessions: m.sessions, moves: m.moves }))
    .sort((a, b) => b.users - a.users || b.sessions - a.sessions);
}

/** The power curve: how many learners were active on 1, 2 ... `days` of the last `days` days. */
export function powerCurve(byDay: Map<string, Set<string>>, today: string, days = MONTH_DAYS) {
  const daysByUser = new Map<string, number>();
  for (const day of lastDays(today, days)) for (const u of byDay.get(day) ?? []) daysByUser.set(u, (daysByUser.get(u) ?? 0) + 1);
  const buckets = Array.from({ length: days }, (_, i) => ({ days: i + 1, users: 0 }));
  for (const n of daysByUser.values()) buckets[n - 1].users++;
  return buckets;
}

/** Days in a row up to today or yesterday on which the learner was active; 0 if neither. */
export function currentStreak(days: Set<string>, today: string) {
  let day = days.has(today) ? today : shiftDay(today, -1);
  let run = 0;
  while (days.has(day)) {
    run++;
    day = shiftDay(day, -1);
  }
  return run;
}

export type Lifecycle = 'new' | 'active' | 'at-risk' | 'lapsed' | 'never';

/** Days since the last activity that still count as active, and as at risk. */
const ACTIVE_WITHIN = 7;
const AT_RISK_WITHIN = MONTH_DAYS;

export const LIFECYCLE: Record<Lifecycle, { label: string; means: string }> = {
  new: { label: 'New', means: `joined in the last ${ACTIVE_WITHIN} days` },
  active: { label: 'Active', means: `practised or answered Recall in the last ${ACTIVE_WITHIN} days` },
  'at-risk': { label: 'At risk', means: `last active ${ACTIVE_WITHIN + 1} to ${AT_RISK_WITHIN} days ago` },
  lapsed: { label: 'Lapsed', means: 'last active longer ago' },
  never: { label: 'Never practised', means: 'joined over a week ago and never practised' },
};

export const isLifecycle = (s: string): s is Lifecycle => Object.hasOwn(LIFECYCLE, s);

/** New for a week after joining; after that, by the last day active. */
export function lifecycle(l: { joined: string; lastActive: string | null }, today: string): Lifecycle {
  if (l.joined > shiftDay(today, -ACTIVE_WITHIN)) return 'new';
  if (!l.lastActive) return 'never';
  if (l.lastActive > shiftDay(today, -ACTIVE_WITHIN)) return 'active';
  if (l.lastActive > shiftDay(today, -AT_RISK_WITHIN)) return 'at-risk';
  return 'lapsed';
}

/** Each learner with their lifecycle state, active days in the last 28 and current streak, from their rows. */
export function learnerStanding<T extends Pick<Learner, 'id' | 'joined' | 'lastActive'>>(learners: T[], rows: ActiveRow[], today: string) {
  const daysByUser = new Map<string, Set<string>>();
  for (const r of rows) addTo(daysByUser, r.userId, r.day);
  const since = monthStart(today);
  return learners.map((l) => {
    const days = daysByUser.get(l.id) ?? new Set<string>();
    return {
      ...l,
      state: lifecycle(l, today),
      days28: [...days].filter((d) => d >= since).length,
      streak: currentStreak(days, today),
    };
  });
}

export interface CourseReach {
  learners: number;
  /** Learners who have learned every chapter. */
  finished: number;
  /** Learners who have learned each chapter, in course order. */
  chapters: number[];
}

/** How far a course's learners get, from the chapters each has learned. Chapters no longer in the course don't count. */
export function courseReach(slugs: string[], learned: { userId: string; slug: string }[]): CourseReach {
  const inCourse = new Set(slugs);
  const slugsByUser = new Map<string, Set<string>>();
  for (const l of learned) if (inCourse.has(l.slug)) addTo(slugsByUser, l.userId, l.slug);
  const learnedSets = [...slugsByUser.values()];
  return {
    learners: learnedSets.length,
    finished: learnedSets.filter((s) => s.size === inCourse.size).length,
    chapters: slugs.map((slug) => learnedSets.filter((s) => s.has(slug)).length),
  };
}

/** A learner's crowns in one course, by level, from chapterCrowns' `course/chapter` keys. */
export function crownCounts(crowns: Record<string, CrownLevel>, openingId: string) {
  const counts: Record<CrownLevel, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
  for (const [key, level] of Object.entries(crowns)) if (key.startsWith(`${openingId}/`)) counts[level]++;
  return counts;
}
