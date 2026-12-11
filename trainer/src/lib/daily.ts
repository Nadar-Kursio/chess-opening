import 'server-only';
import { cache } from 'react';
import { dueCards, endOfDay, syncDeck } from './cards';
import { courseCard, courses } from './catalog';
import { getClub, getOpening, hasOpening } from './content';
import { sparHref, type LineProgress } from './course';
import { query, queryOne } from './db';
import { dayIn, getProgress, getSettings, lastOpening, learnerTimezone } from './progress';
import { isCard } from './recall';
import { afterLesson, checkpointMinutes, dayDone, pathDone, roundsDone, stepMinutes, todayPlan, todayRound, type NextStep, type RecallDay, type TodayInput } from './today';
import { checkpointAsks, finishedToday, forToday, lessonDays, type LessonDays, type NextLink } from './units';

/* The learner's day, read once per request: what is left of today's Recall round and the Today
   plan. Home, the Recall page, the Recall session's end screen, the nav badge and the quests all
   read it here, so they agree on what comes next and on what is done. */

type Card = ReturnType<typeof courseCard>;

/** The due cards today's Recall can ask, most likely forgotten first: the round's count and its session read the same list. */
export const getDueToday = cache(async (userId: string) => {
  const tz = await learnerTimezone();
  return dueCards(userId, endOfDay(tz), dayIn(tz));
});

const DAY_MS = 86_400_000;

/**
 * Today's Recall: the round size the learner chose, the morning load (what was due by tonight as
 * the day began) and how much of it is left, everything due now, and when each Recall answer of
 * today was given.
 */
export const getRecallDay = cache(async (userId: string) => {
  const tz = await learnerTimezone();
  const end = endOfDay(tz);
  const dayStart = new Date(end.getTime() - DAY_MS);
  const [settings, due, answers, morning, saved] = await Promise.all([
    getSettings(userId),
    getDueToday(userId),
    query<{ reviewed_at: Date }>(`select reviewed_at from review_log where user_id = $1 and from_recall and reviewed_at >= $2 order by reviewed_at`, [
      userId,
      dayStart,
    ]),
    // Due as the day began: as the last review before today left it. A card with none was due from
    // its Learn if it was answered today, and is as it was made if it never was.
    query<{ opening_id: string; position_key: string }>(
      `select c.opening_id, c.position_key from review_cards c
        where c.user_id = $1 and c.created_at < $2
          and coalesce(
                (select l.due from review_log l
                  where l.user_id = c.user_id and l.opening_id = c.opening_id and l.position_key = c.position_key and l.reviewed_at < $2
                  order by l.reviewed_at desc limit 1),
                case when exists (select 1 from review_log t
                                   where t.user_id = c.user_id and t.opening_id = c.opening_id and t.position_key = c.position_key)
                     then c.created_at else c.due end) < $3`,
      [userId, dayStart, end],
    ),
    queryOne<{ updated_at: Date }>(`select updated_at from user_settings where user_id = $1`, [userId]),
  ]);
  const morningKeys = new Set(morning.filter((c) => hasOpening(c.opening_id) && isCard(getOpening(c.opening_id), c.position_key)).map((c) => c.position_key));
  const answeredAt = answers.map((a) => new Date(a.reviewed_at).getTime());
  const resizedAt = saved && saved.updated_at >= dayStart ? new Date(saved.updated_at).getTime() : null;
  const day: RecallDay = {
    load: morningKeys.size,
    loadLeft: due.filter((d) => morningKeys.has(d.key)).length,
    due: due.length,
    answeredAt,
    size: settings.recall_round,
    resizedAfter: resizedAt === null ? null : answeredAt.filter((at) => at < resizedAt).length,
  };
  return { ...day, morningKeys, round: todayRound(day) };
});

const isTrap = (c: Card) => c.summary.section === 'traps';

/** A course's next thing on its path, if it is something for today, with what the Today plan says about it. */
export function nextStep(card: Card, byLine: Map<string, LineProgress>, days: LessonDays): NextStep | null {
  const next = forToday(card.progress.next);
  if (!next) return null;
  const op = getOpening(card.summary.id);
  const ch = card.chapters.find((c) => c.slug === next.slug)!;
  const learnedAt = byLine.get(next.slug)?.learned_at;
  const base = {
    courseId: op.id,
    courseName: card.summary.name,
    kind: next.kind,
    chapter: ch.number,
    chapterName: next.name,
    step: next.step,
    isLearnedToday: next.kind === 'lesson' && next.step === 'drill' && days.isToday(learnedAt ?? null),
    href: next.href,
    label: next.label,
  };
  if (next.kind === 'checkpoint') return { ...base, minutes: checkpointMinutes(checkpointAsks(next.unit, byLine)) };
  const line = op.lines[ch.index];
  return { ...base, minutes: stepMinutes(next.step, { plies: line.plies.length - 1 - (line.start ?? 0), yourMoves: ch.yourMoves }) };
}

/** Home's Today: the course to pick up, the plan, and the numbers behind it. */
export const getToday = cache(async (userId: string) => {
  await syncDeck(userId);
  const tz = await learnerTimezone();
  const [progress, recent, day, due] = await Promise.all([getProgress(userId), lastOpening(userId), getRecallDay(userId), getDueToday(userId)]);
  const days = lessonDays(tz);
  const cards = courses().map((o) => courseCard(o, progress.get(o.id), days));
  const repertoire = cards.filter((c) => !isTrap(c));
  // Pick up the course of the last lesson or step, else a course already started, else the first repertoire course with something for today.
  const hasToday = (c: Card) => !!forToday(c.progress.next);
  const resume =
    cards.find((c) => c.summary.id === recent && hasToday(c)) ??
    cards.find((c) => progress.has(c.summary.id) && hasToday(c)) ??
    repertoire.find(hasToday) ??
    null;
  const names = new Map(cards.map((c) => [c.summary.id, c.summary.name]));
  const linesOf = (c: Card): Map<string, LineProgress> => progress.get(c.summary.id) ?? new Map();
  const lessonsDone = cards.flatMap((c) => finishedToday(c.progress.path, linesOf(c), days).map((f) => pathDone(c.summary.name, f, day.round.isBacklog)));
  const input: TodayInput = {
    round: day.round,
    dueCourses: [...new Set(due.map((d) => d.openingId))].map((id) => names.get(id)!),
    next: resume ? nextStep(resume, linesOf(resume), days) : null,
    done: dayDone(roundsDone(day), lessonsDone),
  };
  const sparCourse = resume ?? cards.find((c) => c.summary.id === recent) ?? null;
  const spar =
    sparCourse && [...linesOf(sparCourse).values()].some((l) => l.learned_at) && getClub(sparCourse.summary.id)
      ? { href: sparHref(getOpening(sparCourse.summary.id), sparCourse.summary.orientation), courseName: sparCourse.summary.name }
      : null;
  return { cards, repertoire, progress, linesOf, days, recent, resume, day, input, plan: todayPlan(input), spar };
});

/**
 * Where the end of a lesson or a checkpoint goes: the day's lesson is done, so on to what is left of
 * today's Recall, else "Done for today", with the course's next thing (`path`) beside it. `asked`
 * are the positions the session grades, which leave today's round once it is saved.
 */
export async function onward(userId: string, path: NextLink | null, asked: Iterable<string>) {
  const [today, day, due] = await Promise.all([getToday(userId), getRecallDay(userId), getDueToday(userId)]);
  const graded = new Set(asked);
  const ungraded = due.filter((d) => !graded.has(d.key));
  const round = todayRound({ ...day, due: ungraded.length, loadLeft: ungraded.filter((d) => day.morningKeys.has(d.key)).length });
  return afterLesson({ ...today.input, round }, path);
}
