import 'server-only';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { gradeCards, introduce } from './cards';
import { getOpening } from './content';
import { query, queryOne, transaction } from './db';
import { stepColumn, stepPassed, type LineProgress, type StepKind } from './course';
import { lineCards, ROUND_SIZE, type RoundSize } from './recall';
import type { SoundSet } from './sound';
import type { LessonDays } from './units';
import type { SPEECH_RATES, Voice } from './speech';

export type Mode = StepKind | 'free' | 'review' | 'rush' | 'spar';

/* ---------- the learner's calendar ---------- */

const DAY = new Map<string, Intl.DateTimeFormat>();

/** The learner's timezone, from the cookie the layout sets; UTC until it has. */
export async function learnerTimezone() {
  const tz = (await cookies()).get('tz')?.value ?? 'UTC';
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: tz });
    return tz;
  } catch {
    return 'UTC';
  }
}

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

/** The learner's calendar for the course path's "best tomorrow", read once per request. */
export const learnerDays = cache(async (): Promise<LessonDays> => {
  const tz = await learnerTimezone();
  return { today: dayIn(tz), dayOf: (at) => dayIn(tz, new Date(at)) };
});

function shiftDay(day: string, by: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + by);
  return d.toISOString().slice(0, 10);
}

/* ---------- reads ---------- */

export async function getProgress(userId: string, openingId?: string) {
  const rows = await query<LineProgress & { opening_id: string }>(
    `select opening_id, line_slug, learned_at, drilled_at, recalled_at, quizzed_at, quiz_best,
            clean_runs, runs
       from line_progress
      where user_id = $1 and ($2::text is null or opening_id = $2)`,
    [userId, openingId ?? null],
  );
  const byOpening = new Map<string, Map<string, LineProgress>>();
  for (const row of rows) {
    let m = byOpening.get(row.opening_id);
    if (!m) byOpening.set(row.opening_id, (m = new Map()));
    m.set(row.line_slug, row);
  }
  return byOpening;
}

/** Whether a lesson is learned, in what getProgress read. */
export const learnedIn = (progress: Awaited<ReturnType<typeof getProgress>>) => (openingId: string, slug: string) =>
  !!progress.get(openingId)?.get(slug)?.learned_at;

/** The opening the learner practised most recently, so Home can pick up where they left off. */
export async function lastOpening(userId: string) {
  const row = await queryOne<{ opening_id: string }>(
    `select opening_id from practice_sessions where user_id = $1 order by created_at desc limit 1`,
    [userId],
  );
  return row?.opening_id ?? null;
}

export interface Settings {
  daily_goal: number;
  sound: SoundSet;
  coordinates: boolean;
  narration: boolean;
  voice: Voice;
  /** Percent of normal speaking speed. */
  speech_rate: (typeof SPEECH_RATES)[number];
  /** Recall's daily round; null is everything due. */
  recall_round: RoundSize;
}

const DEFAULT_SETTINGS: Settings = {
  daily_goal: 30,
  sound: 'wood',
  coordinates: true,
  narration: true,
  voice: 'brian',
  speech_rate: 100,
  recall_round: ROUND_SIZE,
};

export async function getSettings(userId: string): Promise<Settings> {
  const row = await queryOne<Settings>(
    `select daily_goal, sound, coordinates, narration, voice, speech_rate, recall_round
       from user_settings where user_id = $1`,
    [userId],
  );
  return row ?? DEFAULT_SETTINGS;
}

export interface Pulse {
  today: number;
  goal: number;
  streak: number;
  /** The last seven days, oldest first: did the learner practise? */
  week: { day: string; label: string; practised: boolean; today: boolean }[];
}

/** Today's moves, the streak and the week — the numbers the header and sidebars show. */
export async function getPulse(userId: string): Promise<Pulse> {
  const tz = await learnerTimezone();
  const today = dayIn(tz);
  const [settings, days] = await Promise.all([
    getSettings(userId),
    query<{ day: string; moves: number }>(
      `select day, sum(correct)::int as moves
         from practice_sessions
        where user_id = $1 and day > $2::date - 400
        group by day order by day desc`,
      [userId, today],
    ),
  ]);
  const practised = new Set(days.map((d) => d.day));
  // A streak survives until the end of today: yesterday's practice still counts this morning.
  let streak = 0;
  let cursor = practised.has(today) ? today : shiftDay(today, -1);
  while (practised.has(cursor)) {
    streak++;
    cursor = shiftDay(cursor, -1);
  }
  const week = Array.from({ length: 7 }, (_, k) => {
    const day = shiftDay(today, k - 6);
    const label = new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', {
      weekday: 'narrow',
      timeZone: 'UTC',
    });
    return { day, label, practised: practised.has(day), today: day === today };
  });
  return {
    today: days.find((d) => d.day === today)?.moves ?? 0,
    goal: settings.daily_goal,
    streak,
    week,
  };
}

export async function getTotals(userId: string) {
  return (
    (await queryOne<{ sessions: number; moves: number; days: number; mistakes: number }>(
      `select count(*)::int as sessions, coalesce(sum(correct), 0)::int as moves,
              count(distinct day)::int as days, coalesce(sum(wrong), 0)::int as mistakes
         from practice_sessions where user_id = $1`,
      [userId],
    )) ?? { sessions: 0, moves: 0, days: 0, mistakes: 0 }
  );
}

/* ---------- writes ---------- */

export interface SessionResult {
  openingId: string;
  lineSlug: string | null;
  mode: Mode;
  correct: number;
  wrong: number;
  hints: number;
  /** Quiz only: the share answered right first time, 0–100. */
  score: number | null;
  /** Positions asked, by key, and whether the learner found the move first time. */
  positions: { key: string; hit: boolean }[];
  /** Started partway through the line: it counts as practice, but neither completes the step nor counts as a run. */
  partial?: boolean;
}

/**
 * Saves a session once: a repeat of the same `clientId` changes nothing and gets the same answer.
 * `at` is when it was played, so Recall and crowns date a late save by its play, not its arrival.
 */
export async function recordSession(userId: string, r: SessionResult, { clientId, day, at }: { clientId: string; day: string; at: Date }) {
  const passed = stepPassed(r);
  await transaction(async (client) => {
    const { rowCount } = await client.query(
      `insert into practice_sessions (user_id, opening_id, line_slug, mode, correct, wrong, hints, day, client_id)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       on conflict (user_id, client_id) do nothing`,
      [userId, r.openingId, r.lineSlug, r.mode, r.correct, r.wrong, r.hints, day, clientId],
    );
    if (!rowCount) return;
    if (r.lineSlug && r.mode !== 'free' && r.mode !== 'review' && r.mode !== 'rush' && r.mode !== 'spar') {
      const column = stepColumn(r.mode);
      const isRun = !r.partial && (r.mode === 'drill' || r.mode === 'recall');
      const isClean = isRun && r.wrong === 0 && r.hints === 0;
      // `column` comes from a fixed map in course.ts, never from input.
      await client.query(
        `insert into line_progress (user_id, opening_id, line_slug, ${column}, quiz_best, runs, clean_runs)
         values ($1, $2, $3, case when $4 then now() end, $5, $6, $7)
         on conflict (user_id, opening_id, line_slug) do update set
           ${column} = coalesce(line_progress.${column}, excluded.${column}),
           quiz_best = greatest(line_progress.quiz_best, excluded.quiz_best),
           runs = line_progress.runs + excluded.runs,
           clean_runs = line_progress.clean_runs + excluded.clean_runs,
           last_practiced_at = now()`,
        [userId, r.openingId, r.lineSlug, passed, r.score, isRun ? 1 : 0, isClean ? 1 : 0],
      );
      // A clean run from memory means the lesson is known: testing out of a checkpoint counts it.
      if (passed && r.mode === 'recall') {
        await client.query(
          `update line_progress set learned_at = coalesce(learned_at, now()), drilled_at = coalesce(drilled_at, now())
            where user_id = $1 and opening_id = $2 and line_slug = $3`,
          [userId, r.openingId, r.lineSlug],
        );
      }
    }
    for (const p of r.positions) {
      await client.query(
        `insert into position_misses (user_id, opening_id, position_key, misses, hits, last_missed_at)
         values ($1, $2, $3, $4, $5, case when $4 > 0 then now() end)
         on conflict (user_id, opening_id, position_key) do update set
           misses = position_misses.misses + excluded.misses,
           hits = position_misses.hits + excluded.hits,
           last_missed_at = coalesce(excluded.last_missed_at, position_misses.last_missed_at),
           last_seen_at = now()`,
        [userId, r.openingId, p.key, p.hit ? 0 : 1, p.hit ? 1 : 0],
      );
    }
    // Learn adds the chapter's moves to the learner's Recall deck; every other session grades them.
    if (r.mode === 'learn' && r.lineSlug) {
      await introduce(client, userId, r.openingId, lineCards(getOpening(r.openingId), r.lineSlug), at);
    } else {
      await gradeCards(client, userId, r.openingId, r.positions, day, at);
      if (passed && r.mode === 'recall' && r.lineSlug) {
        await introduce(client, userId, r.openingId, lineCards(getOpening(r.openingId), r.lineSlug), at);
      }
    }
  });
  return { passed };
}

export async function saveSettings(userId: string, s: Settings) {
  await query(
    `insert into user_settings (user_id, daily_goal, sound, coordinates, narration, voice, speech_rate, recall_round)
     values ($1, $2, $3, $4, $5, $6, $7, $8)
     on conflict (user_id) do update set daily_goal = excluded.daily_goal, sound = excluded.sound,
       coordinates = excluded.coordinates, narration = excluded.narration, voice = excluded.voice,
       speech_rate = excluded.speech_rate, recall_round = excluded.recall_round, updated_at = now()`,
    [userId, s.daily_goal, s.sound, s.coordinates, s.narration, s.voice, s.speech_rate, s.recall_round],
  );
}

/** The coach's mute button in a Learn session. */
export async function saveNarration(userId: string, on: boolean) {
  const s = { ...(await getSettings(userId)), narration: on };
  await saveSettings(userId, s);
}

export async function resetOpening(userId: string, openingId: string) {
  await transaction(async (client) => {
    await client.query('delete from line_progress where user_id = $1 and opening_id = $2', [
      userId,
      openingId,
    ]);
    await client.query('delete from position_misses where user_id = $1 and opening_id = $2', [
      userId,
      openingId,
    ]);
    await client.query('delete from review_cards where user_id = $1 and opening_id = $2', [
      userId,
      openingId,
    ]);
  });
}
