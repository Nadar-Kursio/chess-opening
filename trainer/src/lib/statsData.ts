import 'server-only';
import { getOpening } from './content';
import { query, queryOne } from './db';
import { sideOf } from './recall';
import { courseShape, sanPath } from './repertoire';
import type { Fact } from './repertoireData';
import { fillForecast, stabilityCounts, type ModeRow } from './stats';

/* The stats page's reads. Each is one aggregate over the learner's own rows, on the indexes the
   tables already have: practice_sessions (user_id, day), review_cards' primary key,
   review_log (user_id, reviewed_at). */

/**
 * Each practised day's sessions by mode, back `days` days from `today`. A Rush run saves a session
 * per course it touched, so its runs are counted from rush_runs instead.
 */
export async function practiceByMode(userId: string, today: string, days: number) {
  return query<ModeRow>(
    `select day, mode,
            (case when mode = 'rush'
                  then greatest(1, (select count(*) from rush_runs r where r.user_id = $1 and r.day = ps.day))
                  else count(*) end)::int as sessions,
            count(distinct opening_id || '/' || line_slug)::int as lines,
            sum(correct)::int as correct, sum(wrong)::int as wrong
       from practice_sessions ps
      where user_id = $1 and day > $2::date - $3::int
      group by day, mode`,
    [userId, today, days],
  );
}

/** The deck by stability, grouped on whole days: the bucket edges are whole days. */
export async function deckStability(userId: string) {
  const rows = await query<{ reps: number; stability: number; n: number }>(
    `select least(reps, 1)::int as reps, floor(stability)::int as stability, count(*)::int as n
       from review_cards where user_id = $1 group by 1, 2`,
    [userId],
  );
  return stabilityCounts(rows);
}

/**
 * Cards falling due on each of the next `days` learner days, paused courses and the cards lessons out
 * of Recall hold back (`isLessonOut`, null with none) left out; overdue cards count today. Only a
 * lesson switch needs each card read: it is decided by the course's content, not in SQL.
 */
export async function dueForecast(userId: string, tz: string, today: string, before: Date, isLessonOut: ((openingId: string, key: string) => boolean) | null, days = 7) {
  const fromDeck = `from review_cards where user_id = $1 and due < $4
        and opening_id not in (select opening_id from course_pauses where user_id = $1)`;
  const offset = `((due at time zone $2)::date - $3::date)::int as "offset"`;
  if (!isLessonOut) {
    return fillForecast(await query<{ offset: number; n: number }>(`select ${offset}, count(*)::int as n ${fromDeck} group by 1`, [userId, tz, today, before]), days);
  }
  const rows = await query<{ offset: number; opening_id: string; position_key: string }>(`select ${offset}, opening_id, position_key ${fromDeck}`, [userId, tz, today, before]);
  return fillForecast(
    rows.filter((r) => !isLessonOut(r.opening_id, r.position_key)).map((r) => ({ offset: r.offset, n: 1 })),
    days,
  );
}

/**
 * How often a card that had been answered before was recalled, over the last 30 days and ever.
 * A card's first answer is left out: that's learning it, not remembering it.
 */
export async function retention(userId: string) {
  return (
    (await queryOne<{ recent: number; recent_of: number; ever: number; ever_of: number }>(
      `select count(*) filter (where rating > 1 and reviewed_at > now() - interval '30 days')::int as recent,
              count(*) filter (where reviewed_at > now() - interval '30 days')::int as recent_of,
              count(*) filter (where rating > 1)::int as ever,
              count(*)::int as ever_of
         from (select rating, reviewed_at,
                      row_number() over (partition by opening_id, position_key order by reviewed_at) as n
                 from review_log where user_id = $1) r
        where n > 1`,
      [userId],
    )) ?? { recent: 0, recent_of: 0, ever: 0, ever_of: 0 }
  );
}

export interface WeakPosition {
  openingId: string;
  course: string;
  key: string;
  fen: string;
  from: string | null;
  to: string | null;
  flipped: boolean;
  /** The move that reaches it, or null at the start. */
  after: string | null;
  href: string;
}

/** Where a weak position sits in its course, for a board and a link into the explorer. */
export function placeWeak(f: Pick<Fact, 'openingId' | 'key'>): WeakPosition | null {
  const op = getOpening(f.openingId);
  const side = sideOf(op, f.key);
  if (!side) return null;
  const shape = courseShape(op, side);
  const n = shape.nodes[f.key];
  const sans = sanPath(shape, f.key);
  const params = new URLSearchParams({ side });
  if (sans.length) params.set('at', sans.join('.'));
  return {
    openingId: op.id,
    course: op.name,
    key: f.key,
    fen: n.fen,
    from: n.from,
    to: n.to,
    flipped: side === 'black',
    after: n.num || null,
    href: `/repertoire/${op.id}?${params}`,
  };
}
