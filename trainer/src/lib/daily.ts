import 'server-only';
import { cache } from 'react';
import { dueCards, endOfDay, syncDeck } from './cards';
import { courseCard, courses } from './catalog';
import { getClub, getOpening, hasOpening } from './content';
import { sparHref, type LineProgress } from './course';
import { query, queryOne } from './db';
import { dayBounds } from './dueDays';
import { cookieTimezone, dayIn, getPausedCourses, getPausedLessons, getProgress, getSettings, lastOpening, learnedIn, learnerTimezone } from './progress';
import { questsAfter, questsFor } from './quests';
import { isCard, type RoundSize } from './recall';
import { lessonsOut } from './round';
import {
  afterLesson,
  dayDone,
  pathDone,
  isDayRecord,
  planDay,
  replanDay,
  nextStepOf,
  pickCourse,
  roundsDone,
  todayPlan,
  todayRound,
  replanForPause,
  dayLesson,
  isDayBegun,
  type DayRecord,
  type NextStep,
  type PlanKey,
  type RecallDay,
  type TodayInput,
} from './today';
import { finishedToday, forToday, itemKey, lessonDays, pathItem, type LessonDays, type NextLink, type PathNext } from './units';

/* The learner's day, read once per request. The day's plan is recorded at its first read
   (day_plans) and ticked off against that record all day, so what the learner does can tick it
   but never grow, shrink or reopen it. Home, the Recall page, the Recall session's end screen,
   the nav badge and the quests all read it here, so they agree on what comes next and what is done. */

type Card = ReturnType<typeof courseCard>;

/** Whether the learner's lessons out of Recall hold a course's card back (lessonsOut); null while none is out. */
export const getLessonsOut = cache(async (userId: string) => {
  const paused = await getPausedLessons(userId);
  if (!paused.size) return null;
  return lessonsOut((id) => (hasOpening(id) ? getOpening(id) : null), learnedIn(await getProgress(userId)), paused);
});

const getDeckToday = cache(async (userId: string) => {
  const tz = await learnerTimezone();
  const [paused, isLessonOut] = await Promise.all([getPausedCourses(userId), getLessonsOut(userId)]);
  return dueCards(userId, endOfDay(tz), dayIn(tz), paused, isLessonOut);
});

/** The due cards today's Recall can ask, most likely forgotten first: the round's count and its session read the same list. */
export const getDueToday = async (userId: string) => (await getDeckToday(userId)).due;

/** What the paused courses and the lessons out of Recall have waiting: their due cards that nothing in daily practice asks. */
export const getHeldToday = async (userId: string) => (await getDeckToday(userId)).held;

const isTrap = (c: Card) => c.summary.section === 'traps';

/** A course's step as the Today plan names it: `next` is a thing on the course's path. */
function stepOf(card: Card, next: PathNext, byLine: Map<string, LineProgress>, days: LessonDays): NextStep {
  const op = getOpening(card.summary.id);
  const ch = card.chapters.find((c) => c.slug === next.slug)!;
  return nextStepOf({ id: op.id, name: card.summary.name }, ch, op.lines[ch.index], next, byLine, days);
}

/** A course's next thing on its path, if it is something for today. */
export function nextStep(card: Card, byLine: Map<string, LineProgress>, days: LessonDays): NextStep | null {
  const next = forToday(card.progress.next);
  return next ? stepOf(card, next, byLine, days) : null;
}

/**
 * The learner's courses as they stand: progress, the course to pick up, and what each path finished
 * today. A paused course is never the one picked up, today or tomorrow.
 */
const getCourses = cache(async (userId: string) => {
  await syncDeck(userId);
  const tz = await learnerTimezone();
  const [progress, recent, paused] = await Promise.all([getProgress(userId), lastOpening(userId), getPausedCourses(userId)]);
  const days = lessonDays(tz);
  const cards = courses().map((o) => courseCard(o, progress.get(o.id), days));
  const repertoire = cards.filter((c) => !isTrap(c));
  const linesOf = (c: Card): Map<string, LineProgress> => progress.get(c.summary.id) ?? new Map();
  const order = { isRecent: (c: Card) => c.summary.id === recent, isStarted: (c: Card) => progress.has(c.summary.id), isRepertoire: (c: Card) => !isTrap(c) };
  const isDaily = (c: Card) => !paused.has(c.summary.id);
  const resume = pickCourse(cards, order, (c) => isDaily(c) && !!forToday(c.progress.next));
  const finishes = cards
    .flatMap((c) => finishedToday(c.progress.path, linesOf(c), days).map((finish) => ({ card: c, finish })))
    .sort((a, b) => a.finish.at.getTime() - b.finish.at.getTime());
  // Tomorrow's plan picks its course the same way, once tonight's waiting parts are open.
  const later = pickCourse(cards, order, (c) => isDaily(c) && !!c.progress.tomorrow);
  const waiting = later?.progress.tomorrow;
  return {
    cards,
    repertoire,
    progress,
    linesOf,
    days,
    recent,
    paused,
    resume,
    finishes,
    next: resume ? nextStep(resume, linesOf(resume), days) : null,
    tomorrow: later && waiting?.kind === 'checkpoint' && waiting.isTomorrow ? stepOf(later, waiting, linesOf(later), days) : null,
  };
});

/**
 * The day's record, made at its first read: the morning's due positions (none learned today, and
 * those answered since the day began only if they were due), the rounds and lesson planned from
 * them, and the quests chosen with them.
 */
async function recordDay(userId: string, day: string, { start, end }: { start: Date; end: Date }): Promise<DayRecord> {
  const state = await getCourses(userId);
  const [settings, due, isLessonOut, learnedToday, answered] = await Promise.all([
    getSettings(userId),
    getDueToday(userId),
    getLessonsOut(userId),
    query<{ opening_id: string; position_key: string }>(`select opening_id, position_key from review_cards where user_id = $1 and created_at >= $2`, [
      userId,
      start,
    ]),
    // Due as the day began: as the last review before today left it, or from its Learn if it had none.
    query<{ opening_id: string; position_key: string }>(
      `select distinct l.opening_id, l.position_key from review_log l
         join review_cards c on c.user_id = l.user_id and c.opening_id = l.opening_id and c.position_key = l.position_key
        where l.user_id = $1 and l.reviewed_at >= $2 and c.created_at < $2
          and coalesce((select p.due from review_log p
                         where p.user_id = $1 and p.opening_id = l.opening_id and p.position_key = l.position_key and p.reviewed_at < $2
                         order by p.reviewed_at desc limit 1),
                       c.created_at) < $3`,
      [userId, start, end],
    ),
  ]);
  const newCards = new Set(learnedToday.map((c) => `${c.opening_id}|${c.position_key}`));
  const morning = new Set([
    ...due.filter((d) => !newCards.has(`${d.openingId}|${d.key}`)).map((d) => d.key),
    ...answered
      .filter(
        (c) =>
          hasOpening(c.opening_id) &&
          !state.paused.has(c.opening_id) &&
          !isLessonOut?.(c.opening_id, c.position_key) &&
          isCard(getOpening(c.opening_id), c.position_key),
      )
      .map((c) => c.position_key),
  ]);
  const plan = planDay({ morning: [...morning], size: settings.recall_round, next: state.next, finished: firstFinish(state) });
  const quests = questsFor(userId, day, { hasRound: plan.rounds.length > 0, hasLesson: !!plan.lesson });
  return { ...plan, quests: quests.map((q) => q.id) };
}

/** The first lesson or checkpoint the learner's paths finished today, by its key. */
function firstFinish({ finishes }: Awaited<ReturnType<typeof getCourses>>) {
  const first = finishes[0];
  return first ? { courseId: first.card.summary.id, kind: first.finish.kind, key: first.finish.key } : null;
}

/**
 * Today's record, written at the day's first read with a real timezone; two first reads at once
 * keep one. Until the browser has sent its timezone the plan is worked out but not kept, so a
 * guessed day is never recorded. A stored row in another shape is made again.
 */
async function dayRecord(userId: string, tz: string, isZoneKnown: boolean, bounds: { start: Date; end: Date }) {
  const day = dayIn(tz);
  const read = () => queryOne<{ plan: unknown }>(`select plan from day_plans where user_id = $1 and day = $2`, [userId, day]);
  const row = await read();
  if (row && isDayRecord(row.plan)) return { record: row.plan, isKept: true };
  const record = await recordDay(userId, day, bounds);
  if (!isZoneKnown) return { record, isKept: false };
  if (row) {
    await query(`update day_plans set plan = $3 where user_id = $1 and day = $2`, [userId, day, record]);
    return { record, isKept: true };
  }
  await query(`insert into day_plans (user_id, day, plan) values ($1, $2, $3) on conflict do nothing`, [userId, day, record]);
  const kept = (await read())!.plan;
  return { record: isDayRecord(kept) ? kept : record, isKept: true };
}

/**
 * Today's Recall, read once per request: the day's record and the recorded rounds, what of the
 * morning is still due and when the last of it was answered, everything due now, and when each
 * Recall answer of today was given.
 */
export const getRecallDay = cache(async (userId: string) => {
  const known = await cookieTimezone();
  const tz = known ?? (await learnerTimezone());
  const bounds = dayBounds(tz);
  const [{ record, isKept }, settings, answers] = await Promise.all([
    dayRecord(userId, tz, !!known, bounds),
    getSettings(userId),
    query<{ reviewed_at: Date }>(`select reviewed_at from review_log where user_id = $1 and from_recall and reviewed_at >= $2 order by reviewed_at`, [
      userId,
      bounds.start,
    ]),
  ]);
  const due = await getDueToday(userId);
  const morning = new Set(record.morning);
  const loadLeft = due.filter((d) => morning.has(d.key)).length;
  const cleared =
    record.rounds.length && !loadLeft
      ? await queryOne<{ at: Date | null }>(`select max(reviewed_at) as at from review_log where user_id = $1 and reviewed_at >= $2 and position_key = any($3::text[])`, [
          userId,
          bounds.start,
          record.morning,
        ])
      : null;
  const day: RecallDay = {
    rounds: record.rounds,
    loadLeft,
    clearedAt: cleared?.at ? new Date(cleared.at).getTime() : null,
    due: due.length,
    answeredAt: answers.map((a) => new Date(a.reviewed_at).getTime()),
    size: settings.recall_round,
  };
  return { ...day, record, isKept, dueList: due, morning, round: todayRound(day) };
});

/** Whether today is begun (isDayBegun), as every replan of it judges: a change of round size and a pause alike. */
async function isBegunToday(userId: string, day: { answeredAt: number[]; record: DayRecord }, { start }: { start: Date }) {
  const row = await queryOne<{ n: number }>(`select count(*)::int as n from review_log where user_id = $1 and reviewed_at >= $2 and position_key = any($3::text[])`, [
    userId,
    start,
    day.record.morning,
  ]);
  return isDayBegun({ recallAnswers: day.answeredAt.length, morningAnswered: row?.n ?? 0 });
}

/** The quests the learner has cleared on `day`, which a replan of the day never takes away. */
async function clearedToday(userId: string, day: string) {
  const rows = await query<{ quest: string }>(`select quest from quest_clears where user_id = $1 and day = $2`, [userId, day]);
  return new Set(rows.map((r) => r.quest));
}

/**
 * A change of round size, planned again only while no round is begun (and the lesson with it, as
 * a backlog may start or stop holding it back); once one is, the day stays as recorded.
 */
export async function resizeToday(userId: string, size: RoundSize) {
  const day = await getRecallDay(userId);
  if (!day.isKept) return;
  const state = await getCourses(userId);
  const recorded = day.record.lesson;
  const recordedCard = recorded ? state.cards.find((c) => c.summary.id === recorded.courseId) : undefined;
  const next = recordedCard ? nextStep(recordedCard, state.linesOf(recordedCard), state.days) : recorded ? null : state.next;
  const tz = await learnerTimezone();
  const today = dayIn(tz);
  const [isBegun, cleared] = await Promise.all([isBegunToday(userId, day, dayBounds(tz)), clearedToday(userId, today)]);
  const record = replanDay(day.record, {
    size,
    next,
    finished: firstFinish(state),
    isBegun,
    quests: (shape) => questsAfter(userId, today, shape, day.record.quests, cleared),
  });
  if (record === day.record) return;
  await query(`update day_plans set plan = $3 where user_id = $1 and day = $2`, [userId, today, record]);
}

/** Today's plan after a course is paused, resumed or started over (`reset`): replanForPause. */
export async function replanToday(userId: string, reset: string | null = null) {
  const day = await getRecallDay(userId);
  if (!day.isKept) return;
  const tz = await learnerTimezone();
  const bounds = dayBounds(tz);
  const today = dayIn(tz);
  const [isBegun, cleared] = await Promise.all([isBegunToday(userId, day, bounds), clearedToday(userId, today)]);
  const state = await getCourses(userId);
  const isDone = (lesson: PlanKey) => {
    const card = state.cards.find((c) => c.summary.id === lesson.courseId);
    const item = card ? pathItem(card.summary.id, card.progress.path, state.linesOf(card), lesson, state.days) : null;
    return !!item && 'finish' in item;
  };
  const record = replanForPause(day.record, {
    fresh: isBegun ? null : await recordDay(userId, today, bounds),
    next: state.next,
    isPaused: (id) => state.paused.has(id),
    isDone,
    reset,
    quests: (shape) => questsAfter(userId, today, shape, day.record.quests, cleared),
  });
  if (record === day.record) return;
  await query(`update day_plans set plan = $3 where user_id = $1 and day = $2`, [userId, today, record]);
}

/** Home's Today: the course to pick up, the day's record ticked off, and the numbers behind it. */
export const getToday = cache(async (userId: string) => {
  const [state, day] = await Promise.all([getCourses(userId), getRecallDay(userId)]);
  const { record, dueList: due } = day;
  const { cards, linesOf, days, recent, paused, resume, finishes, next, tomorrow } = state;
  const names = new Map(cards.map((c) => [c.summary.id, c.summary.name]));
  const lessonCard = record.lesson ? cards.find((c) => c.summary.id === record.lesson!.courseId) : undefined;
  const item = lessonCard && record.lesson ? pathItem(lessonCard.summary.id, lessonCard.progress.path, linesOf(lessonCard), record.lesson, days) : null;
  const isHidden = !!item && 'next' in item && paused.has(lessonCard!.summary.id);
  // A record from before checkpoints had parts names a unit: the part it stands for is the day's.
  const planned = dayLesson(item && record.lesson ? { ...record.lesson, key: itemKey(item) } : record.lesson, { isHidden, firstFinish: firstFinish(state) });
  const lessonsDone = finishes.map(({ card, finish }) => pathDone(card.summary.id, card.summary.name, finish, planned));
  // The day's lesson done another way (a test-out) still ticks.
  if (item && 'finish' in item && lessonsDone.every((t) => t.isExtra)) lessonsDone.push(pathDone(lessonCard!.summary.id, lessonCard!.summary.name, item.finish, planned));
  const input: TodayInput = {
    round: day.round,
    dueCourses: [...new Set(due.map((d) => d.openingId))].map((id) => names.get(id)!),
    lesson: item && 'next' in item && !isHidden ? stepOf(lessonCard!, item.next, linesOf(lessonCard!), days) : null,
    isHeldBack: record.isHeldBack,
    next,
    tomorrow,
    done: dayDone(roundsDone(day), lessonsDone),
    pausedCount: paused.size,
  };
  const sparCourse = resume ?? cards.find((c) => c.summary.id === recent && !paused.has(recent)) ?? null;
  const spar =
    sparCourse && [...linesOf(sparCourse).values()].some((l) => l.learned_at) && getClub(sparCourse.summary.id)
      ? { href: sparHref(getOpening(sparCourse.summary.id), sparCourse.summary.orientation), courseName: sparCourse.summary.name }
      : null;
  return { ...state, record, day, input, plan: todayPlan(input), spar };
});

/**
 * Where the end of a lesson, quiz or checkpoint goes: on to what is left of today's plan, else "Done
 * for today", with the course's next thing (`path`) beside it. `finished` is the lesson or
 * checkpoint it finished, if any: the day's drops out of the plan. `asked` are the positions the
 * session grades, which leave today's round once it is saved.
 */
export async function onward(userId: string, path: NextLink | null, asked: Iterable<string>, finished: PlanKey | null) {
  const { day, input } = await getToday(userId);
  const graded = new Set(asked);
  const ungraded = day.dueList.filter((d) => !graded.has(d.key));
  const round = todayRound({ ...day, due: ungraded.length, loadLeft: ungraded.filter((d) => day.morning.has(d.key)).length });
  return afterLesson({ ...input, round }, path, finished);
}
