import 'server-only';
import { cache } from 'react';
import { dueCards, endOfDay, syncDeck } from './cards';
import { courseCard, courses } from './catalog';
import { getClub, getOpening } from './content';
import { sparHref, type LineProgress } from './course';
import { query } from './db';
import { dayIn, getProgress, getSettings, lastOpening, learnerTimezone } from './progress';
import { afterLesson, checkpointMinutes, dayDone, pathDone, roundsDone, stepMinutes, todayPlan, todayRound, type NextStep, type TodayInput } from './today';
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

/** Today's Recall round: the size the learner chose, what is due and what they have answered since their day began, and when. */
export const getRecallDay = cache(async (userId: string) => {
  const tz = await learnerTimezone();
  const [settings, due, answers, graded] = await Promise.all([
    getSettings(userId),
    getDueToday(userId),
    query<{ reviewed_at: Date }>(
      `select reviewed_at from review_log
        where user_id = $1 and from_recall and reviewed_at > now() - interval '2 days'
          and (reviewed_at at time zone $2)::date = $3::date
        order by reviewed_at`,
      [userId, tz, dayIn(tz)],
    ),
    // A card was due today when the review before this one set it due by tonight, or it had none.
    query<{ n: number }>(
      `select count(*)::int as n from review_log r
        where r.user_id = $1 and not r.from_recall and r.reviewed_at > now() - interval '2 days'
          and (r.reviewed_at at time zone $2)::date = $3::date
          and coalesce(
                (select p.due from review_log p
                  where p.user_id = r.user_id and p.opening_id = r.opening_id and p.position_key = r.position_key and p.reviewed_at < r.reviewed_at
                  order by p.reviewed_at desc limit 1),
                '-infinity') <= $4`,
      [userId, tz, dayIn(tz), endOfDay(tz)],
    ),
  ]);
  const day = { due: due.length, answered: answers.length, graded: graded[0]?.n ?? 0, size: settings.recall_round };
  return { ...day, round: todayRound(day), answeredAt: answers.map((a) => new Date(a.reviewed_at).getTime()) };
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
  const lessonsDone = cards.flatMap((c) => finishedToday(c.progress.path, linesOf(c), days).map((f) => pathDone(c.summary.name, f)));
  const input: TodayInput = {
    round: day.round,
    dueCourses: [...new Set(due.map((d) => d.openingId))].map((id) => names.get(id)!),
    next: resume ? nextStep(resume, linesOf(resume), days) : null,
    done: dayDone(roundsDone(day, day.answeredAt), lessonsDone),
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
  const left = due.filter((d) => !graded.has(d.key)).length;
  const round = todayRound({ due: left, answered: day.answered, graded: day.graded + due.length - left, size: day.size });
  return afterLesson({ ...today.input, round }, path);
}
