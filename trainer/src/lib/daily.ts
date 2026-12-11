import 'server-only';
import { cache } from 'react';
import { dueCards, endOfDay, syncDeck } from './cards';
import { courseCard, courses } from './catalog';
import { getClub, getOpening, hasOpening } from './content';
import { sparHref, type LineProgress } from './course';
import { query, queryOne } from './db';
import { dayIn, getProgress, getSettings, lastOpening, learnerTimezone } from './progress';
import { questsFor } from './quests';
import { isCard, type RoundSize } from './recall';
import {
  afterLesson,
  checkpointMinutes,
  dayDone,
  pathDone,
  planDay,
  resizeRounds,
  roundsDone,
  stepMinutes,
  todayPlan,
  todayRound,
  type DayRecord,
  type NextStep,
  type RecallDay,
  type TodayInput,
} from './today';
import { checkpointAsks, finishedToday, forToday, lessonDays, pathItem, type LessonDays, type NextLink, type PathNext } from './units';

/* The learner's day, read once per request. The day's plan is recorded at its first read
   (day_plans) and ticked off against that record all day, so what the learner does can tick it
   but never grow, shrink or reopen it. Home, the Recall page, the Recall session's end screen,
   the nav badge and the quests all read it here, so they agree on what comes next and what is done. */

type Card = ReturnType<typeof courseCard>;

const DAY_MS = 86_400_000;
const dayStartIn = (tz: string) => new Date(endOfDay(tz).getTime() - DAY_MS);

/** The due cards today's Recall can ask, most likely forgotten first: the round's count and its session read the same list. */
export const getDueToday = cache(async (userId: string) => {
  const tz = await learnerTimezone();
  return dueCards(userId, endOfDay(tz), dayIn(tz));
});

const isTrap = (c: Card) => c.summary.section === 'traps';

/** A course's step as the Today plan names it: `next` is a thing on the course's path. */
function stepOf(card: Card, next: PathNext, byLine: Map<string, LineProgress>, days: LessonDays): NextStep {
  const op = getOpening(card.summary.id);
  const ch = card.chapters.find((c) => c.slug === next.slug)!;
  const base = {
    courseId: op.id,
    key: next.kind === 'checkpoint' ? next.unit.key : next.slug,
    slug: next.slug,
    courseName: card.summary.name,
    kind: next.kind,
    chapter: ch.number,
    chapterName: next.name,
    step: next.step,
    isLearnedToday: next.kind === 'lesson' && next.step === 'drill' && days.isToday(byLine.get(next.slug)?.learned_at ?? null),
    href: next.href,
    label: next.label,
  };
  if (next.kind === 'checkpoint') return { ...base, minutes: checkpointMinutes(checkpointAsks(next.unit, byLine)) };
  const line = op.lines[ch.index];
  return { ...base, minutes: stepMinutes(next.step, { plies: line.plies.length - 1 - (line.start ?? 0), yourMoves: ch.yourMoves }) };
}

/** A course's next thing on its path, if it is something for today. */
export function nextStep(card: Card, byLine: Map<string, LineProgress>, days: LessonDays): NextStep | null {
  const next = forToday(card.progress.next);
  return next ? stepOf(card, next, byLine, days) : null;
}

/** The learner's courses as they stand: progress, the course to pick up, and what each path finished today. */
const getCourses = cache(async (userId: string) => {
  await syncDeck(userId);
  const tz = await learnerTimezone();
  const [progress, recent] = await Promise.all([getProgress(userId), lastOpening(userId)]);
  const days = lessonDays(tz);
  const cards = courses().map((o) => courseCard(o, progress.get(o.id), days));
  const repertoire = cards.filter((c) => !isTrap(c));
  const linesOf = (c: Card): Map<string, LineProgress> => progress.get(c.summary.id) ?? new Map();
  // Pick up the course of the last lesson or step, else a course already started, else the first repertoire course with something for today.
  const hasToday = (c: Card) => !!forToday(c.progress.next);
  const resume =
    cards.find((c) => c.summary.id === recent && hasToday(c)) ??
    cards.find((c) => progress.has(c.summary.id) && hasToday(c)) ??
    repertoire.find(hasToday) ??
    null;
  const finishes = cards
    .flatMap((c) => finishedToday(c.progress.path, linesOf(c), days).map((finish) => ({ card: c, finish })))
    .sort((a, b) => a.finish.at.getTime() - b.finish.at.getTime());
  return { cards, repertoire, progress, linesOf, days, recent, resume, finishes, next: resume ? nextStep(resume, linesOf(resume), days) : null };
});

/**
 * The day's record, made at its first read: the morning's due positions (graded today or not, and
 * none learned today), the rounds and lesson planned from them, and the quests chosen with them.
 */
async function recordDay(userId: string, day: string): Promise<DayRecord> {
  const tz = await learnerTimezone();
  const dayStart = dayStartIn(tz);
  const [state, settings, due, learnedToday, answered] = await Promise.all([
    getCourses(userId),
    getSettings(userId),
    getDueToday(userId),
    query<{ opening_id: string; position_key: string }>(`select opening_id, position_key from review_cards where user_id = $1 and created_at >= $2`, [
      userId,
      dayStart,
    ]),
    query<{ opening_id: string; position_key: string }>(
      `select distinct l.opening_id, l.position_key from review_log l
         join review_cards c on c.user_id = l.user_id and c.opening_id = l.opening_id and c.position_key = l.position_key
        where l.user_id = $1 and l.reviewed_at >= $2 and c.created_at < $2`,
      [userId, dayStart],
    ),
  ]);
  const newCards = new Set(learnedToday.map((c) => `${c.opening_id}|${c.position_key}`));
  const morning = new Set([
    ...due.filter((d) => !newCards.has(`${d.openingId}|${d.key}`)).map((d) => d.key),
    ...answered.filter((c) => hasOpening(c.opening_id) && isCard(getOpening(c.opening_id), c.position_key)).map((c) => c.position_key),
  ]);
  const first = state.finishes[0];
  const plan = planDay({
    morning: [...morning],
    size: settings.recall_round,
    next: state.next,
    finished: first ? { courseId: first.card.summary.id, kind: first.finish.kind, key: first.finish.key } : null,
  });
  const quests = questsFor(userId, day, { hasRound: plan.rounds.length > 0, hasLesson: !!plan.lesson });
  return { ...plan, quests: quests.map((q) => q.id) };
}

/** Today's record, written at the day's first read; two first reads at once keep one. */
export const getDayRecord = cache(async (userId: string): Promise<DayRecord> => {
  const day = dayIn(await learnerTimezone());
  const read = () => queryOne<{ plan: DayRecord }>(`select plan from day_plans where user_id = $1 and day = $2`, [userId, day]);
  const row = await read();
  if (row) return row.plan;
  await query(`insert into day_plans (user_id, day, plan) values ($1, $2, $3) on conflict do nothing`, [userId, day, await recordDay(userId, day)]);
  return (await read())!.plan;
});

/** A change of round size mid-day re-sizes today's rounds not yet begun; the ones begun keep their size. */
export async function resizeToday(userId: string, size: RoundSize) {
  const tz = await learnerTimezone();
  const day = dayIn(tz);
  const [row, answers] = await Promise.all([
    queryOne<{ plan: DayRecord }>(`select plan from day_plans where user_id = $1 and day = $2`, [userId, day]),
    queryOne<{ n: number }>(`select count(*)::int as n from review_log where user_id = $1 and from_recall and reviewed_at >= $2`, [userId, dayStartIn(tz)]),
  ]);
  if (!row) return;
  const rounds = resizeRounds(row.plan.rounds, row.plan.morning.length, size, answers?.n ?? 0);
  await query(`update day_plans set plan = jsonb_set(plan, '{rounds}', $3::jsonb) where user_id = $1 and day = $2`, [userId, day, JSON.stringify(rounds)]);
}

/** Today's Recall: the recorded rounds, what of the morning is still due, everything due now, and when each Recall answer of today was given. */
export const getRecallDay = cache(async (userId: string) => {
  const tz = await learnerTimezone();
  const [record, settings, due, answers] = await Promise.all([
    getDayRecord(userId),
    getSettings(userId),
    getDueToday(userId),
    query<{ reviewed_at: Date }>(`select reviewed_at from review_log where user_id = $1 and from_recall and reviewed_at >= $2 order by reviewed_at`, [
      userId,
      dayStartIn(tz),
    ]),
  ]);
  const morning = new Set(record.morning);
  const day: RecallDay = {
    rounds: record.rounds,
    loadLeft: due.filter((d) => morning.has(d.key)).length,
    due: due.length,
    answeredAt: answers.map((a) => new Date(a.reviewed_at).getTime()),
    size: settings.recall_round,
  };
  return { ...day, morning, round: todayRound(day) };
});

/** Home's Today: the course to pick up, the day's record ticked off, and the numbers behind it. */
export const getToday = cache(async (userId: string) => {
  const [state, record, day, due] = await Promise.all([getCourses(userId), getDayRecord(userId), getRecallDay(userId), getDueToday(userId)]);
  const { cards, linesOf, days, recent, resume, finishes, next } = state;
  const names = new Map(cards.map((c) => [c.summary.id, c.summary.name]));
  const lessonCard = record.lesson ? cards.find((c) => c.summary.id === record.lesson!.courseId) : undefined;
  const item = lessonCard && record.lesson ? pathItem(lessonCard.summary.id, lessonCard.progress.path, linesOf(lessonCard), record.lesson) : null;
  const lessonsDone = finishes.map(({ card, finish }) => pathDone(card.summary.id, card.summary.name, finish, record.lesson));
  // The day's lesson done another way (a test-out) still ticks.
  if (item && 'finish' in item && lessonsDone.every((t) => t.isExtra)) lessonsDone.push(pathDone(lessonCard!.summary.id, lessonCard!.summary.name, item.finish, record.lesson));
  const input: TodayInput = {
    round: day.round,
    dueCourses: [...new Set(due.map((d) => d.openingId))].map((id) => names.get(id)!),
    lesson: item && 'next' in item ? stepOf(lessonCard!, item.next, linesOf(lessonCard!), days) : null,
    isHeldBack: record.isHeldBack,
    next,
    done: dayDone(roundsDone(day), lessonsDone),
  };
  const sparCourse = resume ?? cards.find((c) => c.summary.id === recent) ?? null;
  const spar =
    sparCourse && [...linesOf(sparCourse).values()].some((l) => l.learned_at) && getClub(sparCourse.summary.id)
      ? { href: sparHref(getOpening(sparCourse.summary.id), sparCourse.summary.orientation), courseName: sparCourse.summary.name }
      : null;
  return { ...state, record, day, input, plan: todayPlan(input), spar };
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
  const round = todayRound({ ...day, due: ungraded.length, loadLeft: ungraded.filter((d) => day.morning.has(d.key)).length });
  return afterLesson({ ...today.input, round }, path);
}
