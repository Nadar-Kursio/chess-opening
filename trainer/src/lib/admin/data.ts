import 'server-only';
import { query, queryOne } from '../db';
import type { ActiveRow } from './metrics';

/* The admin pages' reads, all read-only. A learner is active on a UTC day they saved a practice
   session or answered a Recall card: `activitySql` says so once, and every read that needs activity
   uses it. Every read picks its learners through `people`, so QA accounts stay out unless asked
   for. Windows like "the last 28 days" start at a UTC midnight the caller names, so they match the
   pages' day arithmetic. Computed on each read, which is fine at thousands of learners; once a page
   takes a second, move the activity into a daily rollup table. */

/** The QA and smoke-test accounts the agents make. */
const QA_EMAILS = '%@example.test';
/** The day before any activity, for reads that want all of it. */
const EVER = '1970-01-01';

const people = (withQa: boolean) => (withQa ? 'true' : `u.email not like '${QA_EMAILS}'`);

/** Midnight UTC of the day a parameter names. */
const utcMidnight = (param: string) => `(${param}::date::timestamp at time zone 'UTC')`;

/** Activity from the day `since` names: one row per session, and one per Recall answer with no sessions or moves (its round counts those). */
const activitySql = (since: string) => `
  select ps.user_id, (ps.created_at at time zone 'UTC')::date as day, ps.mode, 1 as sessions, ps.correct as moves
    from practice_sessions ps where ps.created_at >= ${utcMidnight(since)}
  union all
  select r.user_id, (r.reviewed_at at time zone 'UTC')::date, 'review', 0, 0
    from review_log r where r.reviewed_at >= ${utcMidnight(since)}`;

interface ActivityScope {
  withQa?: boolean;
  /** The first UTC day to read; all history when left out. */
  since?: string;
  userId?: string;
}

/** One row per learner, UTC day and mode. */
export async function activity({ withQa = false, since = EVER, userId }: ActivityScope): Promise<ActiveRow[]> {
  const params: unknown[] = [since];
  const forUser = userId ? `and u.id = $${params.push(userId)}` : '';
  return query<ActiveRow>(
    `select a.user_id as "userId", a.day, a.mode, sum(a.sessions)::int as sessions, sum(a.moves)::int as moves
       from (${activitySql('$1')}) a
       join "user" u on u.id = a.user_id
      where ${people(withQa)} ${forUser}
      group by 1, 2, 3`,
    params,
  );
}

export interface LearnerRow {
  id: string;
  name: string;
  email: string;
  joined: string;
  isQa: boolean;
  firstActive: string | null;
  lastActive: string | null;
  activeDays: number;
  hasLearned: boolean;
  hasRecalled: boolean;
  hasLinkedGames: boolean;
  chaptersLearned: number;
  movesFound: number;
  /** Recall answers since `monthStart`, and how many of them were remembered. */
  answered28: number;
  remembered28: number;
}

/** Every learner with what the users list and the overview need about them, newest first. */
export async function learners(monthStart: string, withQa = false) {
  return query<LearnerRow>(
    `with days as (
       select user_id, min(day) as first, max(day) as last, count(distinct day) as active
         from (${activitySql('$1')}) a group by user_id
     )
     select u.id, u.name, u.email, (u."createdAt" at time zone 'UTC')::date as joined,
            u.email like '${QA_EMAILS}' as "isQa",
            days.first as "firstActive", days.last as "lastActive", coalesce(days.active, 0)::int as "activeDays",
            exists (select 1 from review_log r where r.user_id = u.id) as "hasRecalled",
            exists (select 1 from game_accounts g where g.user_id = u.id) as "hasLinkedGames",
            coalesce(lp.chapters, 0) > 0 as "hasLearned",
            coalesce(lp.chapters, 0)::int as "chaptersLearned",
            coalesce((select sum(correct) from practice_sessions ps where ps.user_id = u.id), 0)::int as "movesFound",
            coalesce(rl.answered, 0)::int as answered28,
            coalesce(rl.remembered, 0)::int as remembered28
       from "user" u
       left join days on days.user_id = u.id
       left join (select user_id, count(*) as chapters from line_progress where learned_at is not null group by user_id) lp on lp.user_id = u.id
       left join (
         select user_id, count(*) as answered, count(*) filter (where rating > 1) as remembered
           from review_log where reviewed_at >= ${utcMidnight('$2')} group by user_id
       ) rl on rl.user_id = u.id
      where ${people(withQa)}
      order by u."createdAt" desc`,
    [EVER, monthStart],
  );
}

export interface ChapterLearned {
  userId: string;
  openingId: string;
  slug: string;
}

/** Every chapter each learner has finished Learn for. */
export async function chaptersLearned(withQa = false) {
  return query<ChapterLearned>(
    `select lp.user_id as "userId", lp.opening_id as "openingId", lp.line_slug as slug
       from line_progress lp join "user" u on u.id = lp.user_id
      where lp.learned_at is not null and ${people(withQa)}`,
  );
}

export interface CourseActivity {
  openingId: string;
  learners: number;
  sessions: number;
  answered: number;
  remembered: number;
}

/** Each course's practice and Recall since `monthStart`. */
export async function courseActivity(monthStart: string, withQa = false) {
  return query<CourseActivity>(
    `select coalesce(s.opening_id, r.opening_id) as "openingId",
            coalesce(s.learners, 0)::int as learners, coalesce(s.sessions, 0)::int as sessions,
            coalesce(r.answered, 0)::int as answered, coalesce(r.remembered, 0)::int as remembered
       from (
         select ps.opening_id, count(distinct ps.user_id) as learners, count(*) as sessions
           from practice_sessions ps join "user" u on u.id = ps.user_id
          where ps.created_at >= ${utcMidnight('$1')} and ${people(withQa)}
          group by 1
       ) s
       full join (
         select rl.opening_id, count(*) as answered, count(*) filter (where rl.rating > 1) as remembered
           from review_log rl join "user" u on u.id = rl.user_id
          where rl.reviewed_at >= ${utcMidnight('$1')} and ${people(withQa)}
          group by 1
       ) r on r.opening_id = s.opening_id`,
    [monthStart],
  );
}

/* ---------- one learner ---------- */

export interface Account {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  joined: Date;
  /** The last UTC day active, all time. */
  lastActive: string | null;
  /** When the learner's newest sign-in was last refreshed: roughly their last visit, a day at a time. */
  lastSeen: Date | null;
  signIns: number;
}

export async function account(userId: string) {
  return queryOne<Account>(
    `select u.id, u.name, u.email, u."emailVerified", u."createdAt" as joined,
            (select max(a.day) from (${activitySql('$2')}) a where a.user_id = u.id) as "lastActive",
            max(s."updatedAt") as "lastSeen", count(s.id)::int as "signIns"
       from "user" u left join "session" s on s."userId" = u.id
      where u.id = $1
      group by u.id`,
    [userId, EVER],
  );
}

export interface ModeTotal {
  mode: string;
  sessions: number;
  correct: number;
  wrong: number;
  last: Date;
}

export async function modeTotals(userId: string) {
  return query<ModeTotal>(
    `select mode, count(*)::int as sessions, sum(correct)::int as correct, sum(wrong)::int as wrong, max(created_at) as last
       from practice_sessions where user_id = $1 group by mode order by sessions desc`,
    [userId],
  );
}

export interface RecentSession {
  at: Date;
  mode: string;
  openingId: string;
  slug: string | null;
  correct: number;
  wrong: number;
  hints: number;
}

export async function recentSessions(userId: string, limit = 30) {
  return query<RecentSession>(
    `select created_at as at, mode, opening_id as "openingId", line_slug as slug, correct, wrong, hints
       from practice_sessions where user_id = $1 order by created_at desc limit $2`,
    [userId, limit],
  );
}

export interface CourseProgressRow {
  openingId: string;
  learned: number;
  lastPractised: Date;
}

export async function courseProgressRows(userId: string) {
  return query<CourseProgressRow>(
    `select opening_id as "openingId", count(*) filter (where learned_at is not null)::int as learned,
            max(last_practiced_at) as "lastPractised"
       from line_progress where user_id = $1 group by opening_id order by "lastPractised" desc`,
    [userId],
  );
}

export interface DeckSummary {
  cards: number;
  due: number;
  /** Cards Recall won't ask for three weeks or more. */
  mature: number;
  lapses: number;
  /** Recall answers since `monthStart`, and how many of them were remembered. */
  answered28: number;
  remembered28: number;
}

/** Stability is in days: 21 is the usual line between young and mature cards. */
export async function deckSummary(userId: string, monthStart: string) {
  return queryOne<DeckSummary>(
    `select count(*)::int as cards, count(*) filter (where due <= now())::int as due,
            count(*) filter (where stability >= 21)::int as mature, coalesce(sum(lapses), 0)::int as lapses,
            (select count(*) from review_log where user_id = $1 and reviewed_at >= ${utcMidnight('$2')})::int as answered28,
            (select count(*) from review_log where user_id = $1 and reviewed_at >= ${utcMidnight('$2')} and rating > 1)::int as remembered28
       from review_cards where user_id = $1`,
    [userId, monthStart],
  );
}

export interface GameAccountRow {
  site: string;
  username: string;
  importedAt: Date | null;
  games: number;
}

export async function gameAccounts(userId: string) {
  return query<GameAccountRow>(
    `select a.site, a.username, a.imported_at as "importedAt",
            (select count(*) from imported_games g where g.user_id = a.user_id and g.site = a.site)::int as games
       from game_accounts a where a.user_id = $1 order by a.site`,
    [userId],
  );
}
