import { STEP_INFO, type Chapter, type LineProgress, type StepKind } from './course.ts';
import type { DayShape } from './quests.ts';
import type { RoundSize } from './recall.ts';
import type { Line } from './types.ts';
import { CHECKPOINT_QUIZ, checkpointAsks, nextKey, partPhrase, type CheckpointPart, type LessonDays, type PathFinish, type PathNext } from './units.ts';

/* Home's Today plan: a checklist of today's Recall round and one lesson (or checkpoint part), with the
   headline that says what is left in one sentence. The plan is recorded as the day begins
   (DayRecord) and ticked off against that record, so the list never grows, shrinks or refills
   behind the learner; anything else done today is an extra. Every end screen hands on to the
   first item not ticked. The plan and the round maths live here, pure, and tests/today.test.ts
   pins them down. */

/** Seconds a Recall question takes, replay included: for time estimates only. */
const RECALL_SECONDS = 12;
/** Seconds per ply a lesson takes: Learn walks the whole line, Drill plays the learner's own moves back. */
const LESSON_SECONDS = 6;
/** What is due passes this many rounds, and new lessons wait while Recall catches up. */
const BACKLOG_ROUNDS = 3;

const minutesFor = (seconds: number) => Math.max(1, Math.round(seconds / 60));
export const recallMinutes = (moves: number) => minutesFor(moves * RECALL_SECONDS);

/** A chapter step's length in minutes: a lesson (Learn then Drill) or one of its later steps. */
export function stepMinutes(step: StepKind, line: { plies: number; yourMoves: number }) {
  return minutesFor(((step === 'learn' ? line.plies : 0) + line.yourMoves) * LESSON_SECONDS);
}

/** A checkpoint's length in minutes: the learner's moves in each line it still asks, and its quizzes' positions. */
export function checkpointMinutes(asks: { lines: Pick<Chapter, 'yourMoves'>[]; quizzes: unknown[] }) {
  return minutesFor(asks.lines.reduce((n, ch) => n + ch.yourMoves, 0) * LESSON_SECONDS + asks.quizzes.length * CHECKPOINT_QUIZ * RECALL_SECONDS);
}

/** What a checkpoint part still asks, in minutes: the path, Home and the part's intro all say this. */
export const partMinutes = (part: CheckpointPart, byLine: Map<string, LineProgress>) => checkpointMinutes(checkpointAsks(part, byLine));

const ROUND_NAME: Record<number, string> = { 10: 'Quick', 20: 'Standard', 40: 'Long' };

/** How a daily round size reads in a picker: its name and what it costs a day. */
export function roundChoice(size: number | null) {
  return size === null ? { label: 'All', note: 'every due move' } : { label: ROUND_NAME[size] ?? `${size} moves`, note: `${size} moves, ${recallMinutes(size)} min` };
}

/**
 * Today's plan as it was recorded at the day's first read, and ticked off against all day: the
 * rounds and the lesson are fixed then, so nothing done later can grow, shrink or reopen them.
 * Stored as JSON (day_plans), so it changes only by adding fields.
 */
export interface DayRecord {
  /** The positions due by tonight as the day began: today's rounds are made of these. */
  morning: string[];
  /** The rounds' sizes, in order: a first round and, past three rounds' worth, a second. */
  rounds: number[];
  /** The day's lesson or checkpoint part, null when a backlog holds a new lesson back or none is left. */
  lesson: PlanKey | null;
  /** A backlog holds a new lesson back today. */
  isHeldBack: boolean;
  /** The day's three quests, chosen with the plan. */
  quests: string[];
  /** The recorded lesson a course's pause moved aside for `lesson`, put back when that course resumes (replanForPause). */
  pausedLesson?: PlanKey;
}

/**
 * A lesson or checkpoint part, by its course and its chapter's slug or the part's key ("foundation/2",
 * or the unit's key when its checkpoint is one part). A part's key is also the tail of its address
 * (`partKey`, `checkpointHref`): change one and stored plans stop finding their part. Records written
 * before checkpoints had parts hold a unit's key for a checkpoint in parts: `pathItem` reads it as
 * the part it stands for.
 */
export interface PlanKey {
  courseId: string;
  kind: 'lesson' | 'checkpoint';
  key: string;
}

/**
 * The day's plan from how it begins: rounds from the morning's due positions and the learner's
 * size; the course's next thing as the lesson unless a backlog holds a new one back. A lesson
 * already finished today (the record made late, on the day it first ships) is the day's lesson.
 */
export function planDay({ morning, size, next, finished }: { morning: string[]; size: RoundSize; next: NextStep | null; finished: PlanKey | null }) {
  const rounds = roundsFor(morning.length, size);
  const isHeldBack = !finished && holdsBack(rounds, next);
  const lesson = finished ?? (next && !isHeldBack ? planKey(next) : null);
  return { morning, rounds, lesson, isHeldBack };
}

/** A backlog (a second round today) holds a new lesson back, and a Drill left from today's Learn with it. */
const holdsBack = (rounds: number[], next: NextStep | null) => rounds.length > 1 && next?.kind === 'lesson' && (next.step === 'learn' || isHalfDone(next));

const planKey = (next: NextStep): PlanKey => ({ courseId: next.courseId, kind: next.kind, key: next.key });

/**
 * The day after a change of round size. Before the day is begun (isDayBegun: no Recall answer yet,
 * and none of the morning answered another way), it is planned again at the new size: a backlog may
 * start or stop holding the lesson back. A lesson kept aside by a pause (`pausedLesson`) stays kept. `next` must be the recorded lesson's current step; when it no longer
 * describes that lesson, only the rounds change, so the day's lesson is never swapped for another.
 * Once a round is begun the record stays as it is, so a clear day never reopens. The quests stay the
 * day's while it keeps its shape; a lesson held back or let in by the new size gets `quests(shape)`.
 */
export function replanDay(
  record: DayRecord,
  { size, next, finished, isBegun, quests }: { size: RoundSize; next: NextStep | null; finished: PlanKey | null; isBegun: boolean; quests: (shape: DayShape) => string[] },
): DayRecord {
  if (isBegun) return record;
  const { lesson } = record;
  if (lesson && !(next?.courseId === lesson.courseId && next.key === lesson.key)) return { ...record, rounds: roundsFor(record.morning.length, size) };
  return reshaped(record, { ...record, ...planDay({ morning: record.morning, size, next, finished }) }, quests);
}

/** `planned` with the quests of `record` while the day keeps its shape (a round or not, a lesson or not), else `quests(shape)`. */
function reshaped(record: DayRecord, planned: DayRecord, quests: (shape: DayShape) => string[]): DayRecord {
  const [was, now] = [shapeOf(record), shapeOf(planned)];
  return { ...planned, quests: was.hasRound === now.hasRound && was.hasLesson === now.hasLesson ? record.quests : quests(now) };
}

/**
 * A day is begun once a Recall answer is given today or one of its morning's positions is answered
 * another way (a lesson's Drill, say). From then on its rounds stay as recorded.
 */
export const isDayBegun = ({ recallAnswers, morningAnswered }: { recallAnswers: number; morningAnswered: number }) => recallAnswers > 0 || morningAnswered > 0;

const shapeOf = (record: DayRecord): DayShape => ({ hasRound: record.rounds.length > 0, hasLesson: !!record.lesson });

/**
 * The day after a course is paused, resumed or started over (`reset`). Before it is begun the day is
 * `fresh`, recorded again from the courses now in daily practice. Once begun, the rounds stay: a
 * lesson of a course now paused and not yet done gives way to `next`, the next thing of a course still
 * in daily practice, unless the backlog would hold that back (planDay's rule), and is kept aside to
 * come back when its course resumes, as long as its stand-in isn't done. With no stand-in the recorded
 * lesson stays, hidden while its course is paused (`dayLesson`). A reset course's lessons leave the
 * record, kept-aside one included. The quests stay as they are while the day keeps its shape (a round
 * or not, a lesson or not); a day of a new shape gets `quests(shape)` (questsAfter).
 */
export function replanForPause(
  record: DayRecord,
  {
    fresh,
    next,
    isPaused,
    isDone,
    reset = null,
    quests,
  }: {
    fresh: DayRecord | null;
    next: NextStep | null;
    isPaused: (courseId: string) => boolean;
    isDone: (lesson: PlanKey) => boolean;
    reset?: string | null;
    quests: (shape: DayShape) => string[];
  },
): DayRecord {
  const planned = fresh ?? begunDay(record, { next, isPaused, isDone, reset });
  return planned === record ? record : reshaped(record, planned, quests);
}

function begunDay(
  record: DayRecord,
  { next, isPaused, isDone, reset }: { next: NextStep | null; isPaused: (courseId: string) => boolean; isDone: (lesson: PlanKey) => boolean; reset: string | null },
): DayRecord {
  const standIn = next && !holdsBack(record.rounds, next) ? planKey(next) : null;
  let day = record;
  if (reset && day.pausedLesson?.courseId === reset) {
    day = { ...day };
    delete day.pausedLesson;
  }
  if (reset && day.lesson?.courseId === reset) day = { ...day, lesson: standIn, isHeldBack: !standIn && holdsBack(day.rounds, next) };
  const { lesson, pausedLesson } = day;
  if (pausedLesson && !isPaused(pausedLesson.courseId) && !(lesson && isDone(lesson))) {
    const restored = { ...day, lesson: pausedLesson };
    delete restored.pausedLesson;
    return restored;
  }
  if (!lesson || !isPaused(lesson.courseId) || isDone(lesson) || !standIn) return day;
  return { ...day, lesson: standIn, pausedLesson: pausedLesson ?? lesson };
}

/**
 * The lesson today's ticks count as the plan's: the recorded one, or, while a pause hides it from the
 * plan, the first lesson or checkpoint finished today, so "Finish today's lesson" can still be done.
 */
export const dayLesson = (recorded: PlanKey | null, { isHidden, firstFinish }: { isHidden: boolean; firstFinish: PlanKey | null }) =>
  isHidden ? firstFinish : recorded;

const isPlanKey = (k: PlanKey | undefined) => typeof k?.courseId === 'string' && (k.kind === 'lesson' || k.kind === 'checkpoint') && typeof k.key === 'string';

/** A stored record as this code reads it; a row in another shape is made again. */
export function isDayRecord(x: unknown): x is DayRecord {
  const r = x as DayRecord | null;
  const strings = (a: unknown) => Array.isArray(a) && a.every((v) => typeof v === 'string');
  const lesson = r?.lesson;
  return (
    !!r &&
    strings(r.morning) &&
    Array.isArray(r.rounds) &&
    r.rounds.every((n) => Number.isInteger(n) && n > 0) &&
    typeof r.isHeldBack === 'boolean' &&
    strings(r.quests) &&
    (lesson === null || isPlanKey(lesson)) &&
    (r.pausedLesson === undefined || isPlanKey(r.pausedLesson))
  );
}

/** Whether a finished lesson or checkpoint is this one: the day's recorded one, say. */
export const isSameItem = (a: PlanKey | null, b: PlanKey | null) => !!a && !!b && a.courseId === b.courseId && a.kind === b.kind && a.key === b.key;

/** Rounds for a morning of `load` due moves: one of the learner's size and, past three rounds' worth, a second. */
function roundsFor(load: number, size: RoundSize) {
  const first = Math.min(size ?? load, load);
  return [first, size !== null && load > BACKLOG_ROUNDS * size ? Math.min(size, load - first) : 0].filter((n) => n > 0);
}

export interface RecallDay {
  /** The recorded rounds' sizes. */
  rounds: number[];
  /** Of the morning's positions, those still due: neither Recall nor a lesson has answered them today. */
  loadLeft: number;
  /** When the last of the morning's positions was answered, once none is left: the time a round ticked that way. */
  clearedAt: number | null;
  /** Everything Recall can ask now, moves learned today included. */
  due: number;
  /** When each of today's Recall answers was given, in order. */
  answeredAt: number[];
  /** The daily round the learner chose; null is everything due. */
  size: RoundSize;
}

export interface Round {
  /** What is left of today's round. */
  left: number;
  /** Due beyond today's first round: a backlog's second round, then what waits for another. */
  rest: number;
  /** Today's Recall is done: its round, and a backlog's second round with it, are ticked. */
  isDone: boolean;
  /** So much was due this morning that a second round comes before any new lesson. */
  isBacklog: boolean;
  /** What is left of the second round a backlog asks for today. */
  second: number;
  /** The size of another round, should the learner want one. */
  another: number;
}

/**
 * The recorded rounds ticked off: today's Recall answers fill them in order, and a round also ticks
 * once nothing of the morning is left for it to ask (a lesson's Drill may answer it all). Answers
 * only grow and the morning's positions only get answered, so a tick never reverts.
 */
function dayRounds({ rounds, loadLeft, clearedAt, answeredAt }: RecallDay) {
  const answered = answeredAt.length;
  let start = 0;
  let budget = loadLeft;
  return rounds.map((moves, k) => {
    const end = start + moves;
    const isTicked = answered >= end || !loadLeft;
    const left = isTicked ? 0 : Math.min(end - Math.max(start, answered), budget);
    budget -= left;
    const round = { moves, isSecond: k === 1, at: isTicked ? (answered >= end ? answeredAt[end - 1] : (clearedAt ?? answeredAt.at(-1) ?? 0)) : null, left };
    start = end;
    return round;
  });
}

export function todayRound(day: RecallDay): Round {
  const rounds = dayRounds(day);
  const left = rounds[0]?.left ?? 0;
  const second = rounds[1]?.left ?? 0;
  const rest = Math.max(0, day.due - left);
  return { left, rest, isDone: rounds.length > 0 && rounds.every((r) => r.at !== null), isBacklog: rounds.length > 1, second, another: Math.min(rest, day.size ?? rest) };
}

/** The Recall round to play now: what is left of today's, else a backlog's second round. */
export const roundNow = (round: Round) => round.left || round.second;

/** How many moves the day's Recall session asks: the round to play now, else another of the learner's size. */
export const roundLimit = (round: Round, size: number | null) => roundNow(round) || (size ?? Infinity);

export const anotherRound = (n: number) => `Another round of ${n}`;
const firstRound = (n: number) => `Recall ${movesWord(n)}`;
const secondRound = (n: number) => `A second round of ${movesWord(n)}`;
const CATCHING_UP = 'Catching up on what is due';

/** A course's next thing on its path, `courseProgress().next`, with what the Today plan says about it. */
export interface NextStep {
  courseId: string;
  /** The chapter's slug, or the checkpoint part's key: what the day's record names it by. */
  key: string;
  /** The chapter it plays: the lesson's, or the checkpoint's first still to pass. */
  slug: string;
  courseName: string;
  kind: 'lesson' | 'checkpoint';
  /** The lesson's chapter number on the path, or the checkpoint's first chapter still to pass. */
  chapter: number;
  /** The chapter's name, or the checkpoint part's ("Foundation checkpoint · part 2 of 3"). */
  chapterName: string;
  /** A checkpoint's, as a sentence names it: "part 2 of the Foundation checkpoint", or "the Foundation checkpoint" in one sitting. */
  partPhrase?: string;
  step: StepKind;
  /** A lesson's Drill whose Learn was today: the learner stopped mid-lesson, and the line is fresh. */
  isLearnedToday: boolean;
  href: string;
  /** The gold button's words for it. */
  label: string;
  minutes: number;
}

/**
 * The course Home picks up, of those `has` holds for: the one played last, else one already started,
 * else the first repertoire course. Today's plan asks for something today; tomorrow's thing asks the
 * same of what tomorrow will offer, so both choose alike.
 */
export function pickCourse<C>(
  courses: C[],
  { isRecent, isStarted, isRepertoire }: { isRecent: (c: C) => boolean; isStarted: (c: C) => boolean; isRepertoire: (c: C) => boolean },
  has: (c: C) => boolean,
): C | null {
  return courses.find((c) => isRecent(c) && has(c)) ?? courses.find((c) => isStarted(c) && has(c)) ?? courses.find((c) => isRepertoire(c) && has(c)) ?? null;
}

/**
 * A course's next thing on its path as the Today plan names it. `ch` is the chapter it plays and
 * `line` that chapter's line, for a lesson's minutes.
 */
export function nextStepOf(
  course: { id: string; name: string },
  ch: Pick<Chapter, 'number' | 'yourMoves'>,
  line: Pick<Line, 'plies' | 'start'>,
  next: PathNext,
  byLine: Map<string, LineProgress>,
  days: LessonDays,
): NextStep {
  const base = {
    courseId: course.id,
    key: nextKey(next),
    slug: next.slug,
    courseName: course.name,
    kind: next.kind,
    chapter: ch.number,
    chapterName: next.name,
    step: next.step,
    isLearnedToday: next.kind === 'lesson' && next.step === 'drill' && days.isToday(byLine.get(next.slug)?.learned_at ?? null),
    href: next.href,
    label: next.label,
  };
  if (next.kind === 'checkpoint') return { ...base, partPhrase: partPhrase(next.part), minutes: partMinutes(next.part, byLine) };
  return { ...base, minutes: stepMinutes(next.step, { plies: line.plies.length - 1 - (line.start ?? 0), yourMoves: ch.yourMoves }) };
}

/** Where a chapter step is, the way a chip or a button names it: "Vienna Game, chapter 3 · Drill". `chapter` is its number. */
export function stepWhere(courseName: string, chapter: number, step: StepKind) {
  return `${shortName(courseName)}, chapter ${chapter}${step === 'learn' ? '' : ` · ${STEP_INFO[step].label}`}`;
}

/** Where a course's next thing is: a chapter step, or "Vienna Game, Foundation checkpoint · part 2 of 4". */
export function nextWhere(next: NextStep) {
  return next.kind === 'checkpoint' ? `${shortName(next.courseName)}, ${next.chapterName}` : stepWhere(next.courseName, next.chapter, next.step);
}

export interface TodayInput {
  round: Round;
  /** Names of the courses the due cards come from, most urgent first, each once. */
  dueCourses: string[];
  /** The day's recorded lesson or checkpoint while it is still to do, as the step it is at now. */
  lesson: NextStep | null;
  /** A backlog holds a new lesson back today. */
  isHeldBack: boolean;
  /** The course's next thing now, planned or not: Home offers it once the day is done. */
  next: NextStep | null;
  /** A checkpoint part best left for tomorrow that comes before `next` on the course's path: tomorrow's thing, not `next`. */
  tomorrow: NextStep | null;
  /** What was finished today, in the order it was done: the record's items, and anything else as an extra. */
  done: Tick[];
  /** How many courses the learner has paused out of daily practice. */
  pausedCount: number;
}

/** Something finished today: Home's list keeps it, ticked. */
export interface Tick {
  kind: 'round' | 'lesson' | 'checkpoint';
  title: string;
  sub: string;
  /** When it was finished, in epoch milliseconds. */
  at: number;
  /** Done beyond the day's plan: a round past today's (and a backlog's second), or a lesson after the day's one. */
  isExtra: boolean;
}

export interface PlanItem {
  /** A Recall round, a unit's checkpoint, or a chapter step (whose 'recall' is the Test). */
  kind: 'round' | 'checkpoint' | StepKind;
  title: string;
  sub: string;
  href: string;
  /** Where it is, for a button that hands on to it: "Vienna Game, chapter 3". */
  where: string;
  minutes: number;
}

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];

/** A count that opens a sentence: words up to twelve, then digits. */
export function countWord(n: number) {
  return n < WORDS.length ? WORDS[n] : String(n);
}

/**
 * A course's name as it reads inside a sentence: a trap course's own part after the colon
 * ("London: the Poisoned b2-Pawn" is the Poisoned b2-Pawn), without a leading "the".
 */
export function shortName(name: string) {
  const own = name.includes(': ') ? name.slice(name.indexOf(': ') + 2) : name;
  return own.replace(/^the /i, '');
}

const STEP_NOUN: Record<StepKind, string> = { learn: 'chapter', drill: 'drill', recall: 'test', quiz: 'quiz' };

function stepPhrase(next: NextStep) {
  if (next.kind === 'checkpoint') return `${next.partPhrase} in ${shortName(next.courseName)}`;
  if (next.step === 'learn') return `a new ${shortName(next.courseName)} chapter`;
  return `your ${shortName(next.courseName)} ${STEP_NOUN[next.step]}`;
}

/**
 * A lesson left between its Learn and its Drill today. As the day's lesson it comes first, because
 * it is a minute and the line is fresh; a Drill whose Learn was an earlier day is just the next lesson.
 */
const isHalfDone = (next: NextStep | null) => next?.kind === 'lesson' && next.step === 'drill' && next.isLearnedToday;

/** What today's plan has ticked, as the quests count it. */
export function dayCounts(input: TodayInput) {
  const planned = input.done.filter((t) => !t.isExtra);
  return {
    lessons: planned.filter((t) => t.kind !== 'round').length,
    checkpoints: input.done.filter((t) => t.kind === 'checkpoint').length,
    recallRounds: planned.filter((t) => t.kind === 'round').length,
    planDone: dayProgress(input).isClear ? 1 : 0,
  };
}

/**
 * The course's next thing when today's plan doesn't hold it, for Home to offer quietly: a lesson a
 * backlog holds back, a Drill left after an extra Learn, or what comes after the day's lesson.
 */
export function later({ next, lesson, isHeldBack }: TodayInput): { next: NextStep; why: 'backlog' | 'drill' | 'done' } | null {
  if (!next || lesson?.href === next.href) return null;
  return { next, why: isHalfDone(next) ? 'drill' : isHeldBack ? 'backlog' : 'done' };
}

/** How Home names a Drill left after an extra Learn, in Keep going and under the board alike. */
export const finishDrill = (next: NextStep) => `Finish your drill: ${nextWhere(next)}`;

export function headline(input: TodayInput) {
  const { round, next, lesson: planned } = input;
  const moves = (n: number) => `${countWord(n)} ${n === 1 ? 'move' : 'moves'} to recall`;
  if (planned && isHalfDone(planned)) {
    return `Finish ${stepPhrase(planned)}${round.left ? `, then ${moves(round.left).toLowerCase()}` : ''}.`;
  }
  const then = round.second ? 'then a second round' : planned ? `then ${stepPhrase(planned)}` : '';
  if (round.left) return `${moves(round.left)}${then ? `, ${then}` : ''}.`;
  if (round.second) return 'One more Recall round before anything new.';
  if (planned) return `Up next: ${stepPhrase(planned)}.`;
  if (round.isDone || next || input.done.length) return 'Done for today.';
  return input.pausedCount ? 'Nothing is due in the courses you practise daily.' : 'Every chapter is done and nothing is due.';
}

/** Course names inside a sentence: two, then how many more. */
export function courseList(names: string[]) {
  if (names.length <= 2) return names.join(' and ');
  return `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`;
}

export const movesWord = (n: number) => `${n} ${n === 1 ? 'move' : 'moves'}`;

/** A plan item as the button that hands on to it. */
export function planAction(item: PlanItem) {
  return { href: item.href, label: item.kind === 'round' ? item.title : `Next: ${item.where}` };
}

export const DONE_FOR_TODAY = { href: '/', label: 'Done for today' };

/** What a session just finished, for the plan's next item: a Recall round, or a lesson or checkpoint by its key. */
export type Finished = 'round' | PlanKey;

/**
 * The plan's first item now, by `liveNext`, which /today/next redirects to: an end screen's
 * label is worked out when its page loads, and its button lands on what is really next when tapped.
 */
export function todayNextHref(after: Finished | null) {
  if (!after) return '/today/next';
  if (after === 'round') return '/today/next?after=round';
  return `/today/next?${new URLSearchParams({ after: 'lesson', course: after.courseId, kind: after.kind, key: after.key })}`;
}

/** What `todayNextHref` put in the address, read back. */
export function finishedFrom(params: URLSearchParams): Finished | null {
  if (params.get('after') === 'round') return 'round';
  const [courseId, kind, key] = ['course', 'kind', 'key'].map((k) => params.get(k));
  return params.get('after') === 'lesson' && courseId && key && (kind === 'lesson' || kind === 'checkpoint') ? { courseId, kind, key } : null;
}

/** The plan once a session is over, its own save perhaps not landed yet: without the day's lesson if that is what it finished. */
const planAfter = (input: TodayInput, finished: PlanKey | null) => todayPlan(isSameItem(input.lesson, finished) ? { ...input, lesson: null } : input);

/**
 * The live plan's next item once a session is over: after the day's lesson no lesson, after a
 * round no round; any other lesson or checkpoint leaves the day as it was. Home when the day is done.
 */
export function liveNext(input: TodayInput, after: Finished | null) {
  const plan = after === 'round' ? todayPlan(input) : planAfter(input, after);
  return plan.find((p) => after !== 'round' || p.kind !== 'round')?.href ?? '/';
}

/**
 * Where a finished lesson, quiz or checkpoint hands on: to what is left of today's plan (the day's
 * lesson too, unless that is what was just finished), else "Done for today"; the course's next
 * thing (`path`) stays one tap away. `input` holds the round as it will be once the session's own
 * moves are graded.
 */
export function afterLesson(input: TodayInput, path: { href: string; label: string } | null, finished: PlanKey | null) {
  const item = planAfter(input, finished)[0];
  const primary = item ? { href: todayNextHref(finished), label: planAction(item).label, reload: true } : DONE_FOR_TODAY;
  return { ...primary, ...(path ? { also: path } : {}) };
}

/** What is left to do today, in order: the Recall round and a backlog's second, then the day's lesson. A half-done lesson comes first. */
export function todayPlan(input: TodayInput): PlanItem[] {
  const { round, dueCourses, lesson: next } = input;
  const plan: PlanItem[] = [];
  if (round.left) {
    plan.push({
      kind: 'round',
      title: firstRound(round.left),
      sub: `${courseList(dueCourses)}, most likely forgotten first`,
      href: '/recall/session',
      where: 'your Recall round',
      minutes: recallMinutes(round.left),
    });
  }
  if (round.second) {
    plan.push({
      kind: 'round',
      title: secondRound(round.second),
      sub: `${CATCHING_UP}, most likely forgotten first`,
      href: '/recall/session',
      where: 'a second Recall round',
      minutes: recallMinutes(round.second),
    });
  }
  if (next) {
    plan[isHalfDone(next) ? 'unshift' : 'push']({
      kind: next.kind === 'checkpoint' ? 'checkpoint' : next.step,
      title: next.chapterName,
      sub:
        next.kind === 'checkpoint'
          ? `Lines from memory and quiz positions · ${next.courseName}`
          : `${STEP_INFO[next.step].label} · ${next.courseName}, chapter ${next.chapter}`,
      href: next.href,
      where: nextWhere(next),
      minutes: next.minutes,
    });
  }
  return plan;
}

/** Why a backlog gave today a second round, or moved the next lesson out of the plan: only while a round is still to play. */
export function backlogNote(input: TodayInput) {
  const { round } = input;
  if (!roundNow(round) || (!round.second && !input.isHeldBack)) return null;
  return `${round.left + round.rest} moves are due, so Recall comes before anything new today.`;
}

/**
 * Today's Recall rounds already played, ticked in the order they were done: the day's rounds as the
 * morning load sized them, then every answer past them as extra rounds of the learner's size.
 */
export function roundsDone(day: RecallDay): Tick[] {
  const rounds = dayRounds(day);
  const ticks: Tick[] = rounds.flatMap((r) =>
    r.at === null
      ? []
      : [{ kind: 'round' as const, title: r.isSecond ? secondRound(r.moves) : firstRound(r.moves), sub: r.isSecond ? CATCHING_UP : 'Today’s round', at: r.at, isExtra: false }],
  );
  const planned = rounds.reduce((n, r) => n + r.moves, 0);
  const chunk = day.size ?? Infinity;
  for (let from = planned; from < day.answeredAt.length; from += chunk) {
    const to = Math.min(from + chunk, day.answeredAt.length);
    ticks.push({ kind: 'round', title: anotherRound(to - from), sub: 'An extra round', at: day.answeredAt[to - 1], isExtra: true });
  }
  return ticks;
}

/** A lesson or checkpoint the learner's path finished today, as its ticked item: the day's recorded lesson, or an extra. */
export function pathDone(courseId: string, courseName: string, finish: PathFinish, lesson: PlanKey | null): Tick {
  const at = finish.at.getTime();
  const isExtra = !isSameItem(lesson, { courseId, kind: finish.kind, key: finish.key });
  if (finish.kind === 'checkpoint') return { kind: 'checkpoint', title: finish.name, sub: `Passed · ${courseName}`, at, isExtra };
  return { kind: 'lesson', title: finish.name, sub: `Lesson · ${courseName}, chapter ${finish.chapter}`, at, isExtra };
}

/** Today's ticks in the order they were done. */
export const dayDone = (rounds: Tick[], lessons: Tick[]) => [...rounds, ...lessons].sort((a, b) => a.at - b.at);

/** How far through today's plan the learner is. The plan is the daily goal: what it ticked, against that and what is left. */
export function dayProgress(input: TodayInput) {
  const ticked = input.done.filter((d) => !d.isExtra).length;
  const total = ticked + todayPlan(input).length;
  return { ticked, total, isClear: total > 0 && ticked === total };
}

export type DayProgress = ReturnType<typeof dayProgress>;

/** The plan's progress in words, for a ring's label; null on a day with nothing to do. */
export function dayStatus({ ticked, total, isClear }: DayProgress) {
  if (!total) return null;
  return isClear ? 'Daily goal done' : `${ticked} of ${total} done`;
}

/** Home's gold button: it starts the day, then continues it; none once the day is clear. */
export function dayAction(input: TodayInput) {
  const plan = todayPlan(input);
  if (!plan.length) return null;
  const minutes = plan.reduce((n, p) => n + p.minutes, 0);
  return { href: plan[0].href, label: `${dayProgress(input).ticked ? 'Continue' : 'Start today'} · about ${minutes} min` };
}

/**
 * What Home's board picture of the course's next thing says, and the step it pictures: today's
 * lesson or checkpoint while the plan holds it, a Drill left after an extra Learn, the lesson a
 * backlog holds back while Recall catches up, else tomorrow's (a part waiting for tomorrow before
 * the path's next lesson). It opens the lesson only when that is the gold button's next item too.
 */
export function boardCaption(input: TodayInput) {
  const { next, lesson, tomorrow } = input;
  if (lesson) {
    const plan = todayPlan(input);
    return { lead: `Today’s lesson: ${nextWhere(lesson)}`, isLink: plan[0].href === lesson.href, step: lesson };
  }
  if (next && isHalfDone(next)) return { lead: finishDrill(next), isLink: false, step: next };
  if (next && input.isHeldBack && roundNow(input.round)) return { lead: `${shortName(next.courseName)}, chapter ${next.chapter} · after Recall catches up`, isLink: false, step: next };
  const up = tomorrow ?? next;
  return up ? { lead: `Up next tomorrow: ${nextWhere(up)}`, isLink: false, step: up } : null;
}

/** The plan once a Recall round of `asked` moves is over: what its end screen hands on to. The round asks the morning's moves first. */
export function afterRound(input: TodayInput, asked: number, day: RecallDay): PlanItem[] {
  const now = day.answeredAt.at(-1) ?? 0;
  const round = todayRound({
    ...day,
    due: Math.max(0, day.due - asked),
    loadLeft: Math.max(0, day.loadLeft - asked),
    answeredAt: [...day.answeredAt, ...Array<number>(asked).fill(now)],
  });
  return todayPlan({ ...input, round });
}

/**
 * Club coverage as sidelines.py writes it: `coverage` gives, per chapter or sideline, the percent of
 * club replies in the opponent's first moves that it teaches, so the learner's share is the sum
 * over what they have learned and the course's own is the sum over everything.
 */
// A rare sideline adds a fraction of a percent, and studying it should still move the number.
export const clubPercent = (n: number) => (n === 0 ? '0' : n < 0.1 ? 'under 0.1' : n.toFixed(n < 10 ? 1 : 0));

export function clubShare(coverage: Record<string, number>, learned: Iterable<string>) {
  let studied = 0;
  for (const slug of learned) studied += coverage[slug] ?? 0;
  const available = Object.values(coverage).reduce((n, w) => n + w, 0);
  return { studied, available };
}

/** The piece a move moves, as the letter the piece images are named by. */
export function movedPiece(san: string) {
  if (san.startsWith('O-O')) return 'K';
  return san && 'NBRQK'.includes(san[0]) ? san[0] : 'P';
}
