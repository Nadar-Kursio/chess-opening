import { STEP_INFO, type Chapter, type StepKind } from './course.ts';
import type { RoundSize } from './recall.ts';
import { CHECKPOINT_QUIZ, type PathFinish } from './units.ts';

/* Home's Today plan: a checklist of today's Recall round and one lesson (or checkpoint), with the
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
  /** The day's lesson or checkpoint, null when a backlog holds a new lesson back or none is left. */
  lesson: PlanKey | null;
  /** A backlog holds a new lesson back today. */
  isHeldBack: boolean;
  /** The day's three quests, chosen with the plan. */
  quests: string[];
}

/** A lesson or checkpoint, by its course and its chapter's slug or its unit's key. */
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
  const isHeldBack = !finished && rounds.length > 1 && next?.kind === 'lesson' && (next.step === 'learn' || isHalfDone(next));
  const lesson = finished ?? (next && !isHeldBack ? { courseId: next.courseId, kind: next.kind, key: next.key } : null);
  return { morning, rounds, lesson, isHeldBack };
}

/**
 * The rounds after a change of round size: a round already begun keeps its size, and the ones not
 * yet begun are sized again, the second only if the morning is still past three rounds of the new size.
 */
export function resizeRounds(rounds: number[], load: number, size: RoundSize, answered: number) {
  const kept: number[] = [];
  let start = 0;
  for (const moves of rounds) {
    if (answered <= start) break;
    kept.push(moves);
    start += moves;
  }
  if (!kept.length) return roundsFor(load, size);
  const left = load - start;
  return kept.length === 1 && size !== null && load > BACKLOG_ROUNDS * size && left > 0 ? [...kept, Math.min(size, left)] : kept;
}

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
function dayRounds({ rounds, loadLeft, answeredAt }: RecallDay) {
  const answered = answeredAt.length;
  let start = 0;
  let budget = loadLeft;
  return rounds.map((moves, k) => {
    const end = start + moves;
    const isTicked = answered >= end || !loadLeft;
    const left = isTicked ? 0 : Math.min(end - Math.max(start, answered), budget);
    budget -= left;
    const round = { moves, isSecond: k === 1, at: isTicked ? (answeredAt[Math.min(end, answered) - 1] ?? 0) : null, left };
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
  /** The chapter's slug, or the checkpoint's unit key: what the day's record names it by. */
  key: string;
  /** The chapter it plays: the lesson's, or the checkpoint's first still to pass. */
  slug: string;
  courseName: string;
  kind: 'lesson' | 'checkpoint';
  /** The lesson's chapter number on the path, or the checkpoint's first chapter still to pass. */
  chapter: number;
  /** The chapter's name, or the checkpoint's ("Foundation checkpoint"). */
  chapterName: string;
  step: StepKind;
  /** A lesson's Drill whose Learn was today: the learner stopped mid-lesson, and the line is fresh. */
  isLearnedToday: boolean;
  href: string;
  /** The gold button's words for it. */
  label: string;
  minutes: number;
}

/** Where a chapter step is, the way a chip or a button names it: "Vienna Game, chapter 3 · Drill". `chapter` is its number. */
export function stepWhere(courseName: string, chapter: number, step: StepKind) {
  return `${shortName(courseName)}, chapter ${chapter}${step === 'learn' ? '' : ` · ${STEP_INFO[step].label}`}`;
}

/** Where a course's next thing is: a chapter step, or "Vienna Game, Foundation checkpoint". */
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
  /** What was finished today, in the order it was done: the record's items, and anything else as an extra. */
  done: Tick[];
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
  if (next.kind === 'checkpoint') return `the ${next.chapterName} in ${shortName(next.courseName)}`;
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
  return 'Every chapter is done and nothing is due.';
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

/** What a session just finished, for the plan's next item: a lesson or checkpoint, or a Recall round. */
export type Finished = 'lesson' | 'round';

/**
 * The plan's first item now, by `liveNext`, which /today/next redirects to: an end screen's
 * label is worked out when its page loads, and its button lands on what is really next when tapped.
 */
export const todayNextHref = (after: Finished) => `/today/next?after=${after}`;

/**
 * The live plan's next item once a session of the kind `after` is over, its own save perhaps not
 * landed yet: after a lesson no lesson (that was today's), after a round no round. Home when the
 * day is done.
 */
export function liveNext(input: TodayInput, after: Finished | null) {
  const plan = after === 'lesson' ? todayPlan({ ...input, lesson: null }) : todayPlan(input);
  return plan.find((p) => after !== 'round' || p.kind !== 'round')?.href ?? '/';
}

/**
 * Where a finished lesson or checkpoint hands on: the day's lesson is done, so to what is left of
 * today's Recall, else "Done for today"; the course's next thing (`path`) stays one tap away.
 * `input` holds the round as it will be once the session's own moves are graded.
 */
export function afterLesson(input: TodayInput, path: { href: string; label: string } | null) {
  const item = todayPlan({ ...input, lesson: null })[0];
  const primary = item ? { href: todayNextHref('lesson'), label: planAction(item).label, reload: true } : DONE_FOR_TODAY;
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
  const isExtra = lesson?.courseId !== courseId || lesson.kind !== finish.kind || lesson.key !== finish.key;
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
 * What Home's board picture of the course's next thing says: today's lesson or checkpoint while the
 * plan holds it, a Drill left after an extra Learn, the lesson a backlog holds back while Recall
 * catches up, else tomorrow's. It opens the lesson only when that is the gold button's next item too.
 */
export function boardCaption(input: TodayInput) {
  const { next, lesson } = input;
  if (lesson) {
    const plan = todayPlan(input);
    return { lead: `Today’s lesson: ${nextWhere(lesson)}`, isLink: plan[0].href === lesson.href };
  }
  if (!next) return null;
  if (isHalfDone(next)) return { lead: finishDrill(next), isLink: false };
  if (input.isHeldBack && roundNow(input.round)) return { lead: `${shortName(next.courseName)}, chapter ${next.chapter} · after Recall catches up`, isLink: false };
  return { lead: `Up next tomorrow: ${nextWhere(next)}`, isLink: false };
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
