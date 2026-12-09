import { shiftDay } from '../stats.ts';

/* The admin pages' arithmetic: who was active when, and what that says about growth, retention and
   how the app is used. Pure, on rows the database has already reduced, so tests/admin.test.ts checks
   it without a database. A learner is active on a day they saved a practice session of any kind,
   counted on their own calendar day, as the app stores it. */

/** One learner's sessions of one mode on one day. */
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
  /** The first day the learner was ever active, if they have been. */
  firstActive: string | null;
  /** Distinct days active, all time. */
  activeDays: number;
  hasLearned: boolean;
  hasRecalled: boolean;
  hasLinkedGames: boolean;
}

/** What each stored mode is called in the app. `recall` is a chapter's Test step; Recall rounds save as `review`. */
export const MODE_LABEL: Record<string, string> = {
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

/** The Monday a day's week starts on. */
export function weekOf(day: string) {
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  return shiftDay(day, -((weekday + 6) % 7));
}

/** The learners active on each day. */
export function activeByDay(rows: ActiveRow[]) {
  const out = new Map<string, Set<string>>();
  for (const r of rows) {
    let users = out.get(r.day);
    if (!users) out.set(r.day, (users = new Set()));
    users.add(r.userId);
  }
  return out;
}

/** Distinct learners active in the `days` days up to and including `today`. */
export function activeIn(byDay: Map<string, Set<string>>, today: string, days: number) {
  const users = new Set<string>();
  for (let k = 0; k < days; k++) for (const u of byDay.get(shiftDay(today, -k)) ?? []) users.add(u);
  return users;
}

/** The last `n` days up to and including `today`, oldest first. */
export function lastDays(today: string, n: number) {
  return Array.from({ length: n }, (_, k) => shiftDay(today, k - n + 1));
}

/** Active learners each day for the last `n` days, oldest first. */
export function dailyActives(byDay: Map<string, Set<string>>, today: string, n: number) {
  return lastDays(today, n).map((day) => ({ day, value: byDay.get(day)?.size ?? 0 }));
}

/**
 * DAU/MAU: the average day's actives over the last 28 days, as a share of everyone active in them.
 * Null with nobody active, since 0% would read as a verdict on an empty month.
 */
export function stickiness(byDay: Map<string, Set<string>>, today: string) {
  const month = activeIn(byDay, today, 28).size;
  if (!month) return null;
  const days = dailyActives(byDay, today, 28);
  return days.reduce((n, d) => n + d.value, 0) / days.length / month;
}

/** Signups each week for the last `n` weeks, oldest first; the last week is the one in progress. */
export function weeklySignups(learners: Pick<Learner, 'joined'>[], today: string, n: number) {
  const counts = new Map<string, number>();
  for (const l of learners) counts.set(weekOf(l.joined), (counts.get(weekOf(l.joined)) ?? 0) + 1);
  const thisWeek = weekOf(today);
  return Array.from({ length: n }, (_, k) => {
    const day = shiftDay(thisWeek, (k - n + 1) * 7);
    return { day, value: counts.get(day) ?? 0 };
  });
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
  const byWeek = new Map<string, Set<string>>();
  for (const r of rows) {
    const week = weekOf(r.day);
    let users = byWeek.get(week);
    if (!users) byWeek.set(week, (users = new Set()));
    users.add(r.userId);
  }
  const thisWeek = weekOf(today);
  return Array.from({ length: n }, (_, k) => {
    const week = shiftDay(thisWeek, (k - n + 1) * 7);
    const now = byWeek.get(week) ?? new Set<string>();
    const before = byWeek.get(shiftDay(week, -7)) ?? new Set<string>();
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

export interface Cohort {
  week: string;
  size: number;
  /** Share of the cohort active in each week since it joined, week 0 first; up to this week only. */
  weeks: number[];
}

/** Weekly signup cohorts, the last `n` oldest first, each with its share active week by week. */
export function cohorts(learners: Pick<Learner, 'id' | 'joined'>[], rows: ActiveRow[], today: string, n: number): Cohort[] {
  const activeWeeks = new Map<string, Set<string>>();
  for (const r of rows) {
    let weeks = activeWeeks.get(r.userId);
    if (!weeks) activeWeeks.set(r.userId, (weeks = new Set()));
    weeks.add(weekOf(r.day));
  }
  const thisWeek = weekOf(today);
  return Array.from({ length: n }, (_, k) => {
    const week = shiftDay(thisWeek, (k - n + 1) * 7);
    const members = learners.filter((l) => weekOf(l.joined) === week);
    const spans = n - k;
    const weeks = Array.from({ length: spans }, (_, w) => {
      const at = shiftDay(week, w * 7);
      const active = members.filter((m) => activeWeeks.get(m.id)?.has(at)).length;
      return members.length ? active / members.length : 0;
    });
    return { week, size: members.length, weeks };
  });
}

/** How far learners have come: each step counts everyone who has done it, whatever they did before. */
export function funnel(learners: Learner[]) {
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

export const LIFECYCLE_LABEL: Record<Lifecycle, string> = {
  new: 'New',
  active: 'Active',
  'at-risk': 'At risk',
  lapsed: 'Lapsed',
  never: 'Never practised',
};

/** New for a week after joining; after that, active within the last 7 days, at risk within 28, lapsed beyond. */
export function lifecycle(l: { joined: string; lastActive: string | null }, today: string): Lifecycle {
  if (l.joined > shiftDay(today, -7)) return 'new';
  if (!l.lastActive) return 'never';
  if (l.lastActive > shiftDay(today, -7)) return 'active';
  if (l.lastActive > shiftDay(today, -28)) return 'at-risk';
  return 'lapsed';
}

/** The power-user curve: how many learners were active on 1, 2 ... `days` of the last `days` days. */
export function powerCurve(byDay: Map<string, Set<string>>, today: string, days = 28) {
  const counts = new Map<string, number>();
  for (let k = 0; k < days; k++) for (const u of byDay.get(shiftDay(today, -k)) ?? []) counts.set(u, (counts.get(u) ?? 0) + 1);
  const out = Array.from({ length: days }, (_, i) => ({ days: i + 1, users: 0 }));
  for (const n of counts.values()) out[n - 1].users++;
  return out;
}
