import { STEP_INFO, type Chapter, type StepKind } from './course.ts';
import { CHECKPOINT_QUIZ, type PathFinish } from './units.ts';

/* Home's Today plan: a checklist of today's Recall round and one lesson (or checkpoint), with the
   headline that says what is left in one sentence. What was finished today stays on it, ticked,
   in the order it was done, so the list never refills behind the learner. Every end screen hands
   on to the first item not ticked, and once the day's lesson is done and the round with it, the
   day is done. The plan and the round maths live here, pure, and tests/today.test.ts pins them down. */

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

export interface RecallDay {
  /** Moves due by the end of the learner's day. */
  due: number;
  /** Recall answers already given today. */
  answered: number;
  /** Moves that were due today and were answered outside Recall: a lesson's Drill or a checkpoint grades them too. */
  graded: number;
  /** The daily round the learner chose; null is everything due. */
  size: number | null;
}

export interface Round {
  /** What is left of today's round. */
  left: number;
  /** Due beyond today's round: it waits for the next rounds. */
  rest: number;
  /** Today's Recall is done: the round was played, and a backlog's second round with it. */
  isDone: boolean;
  /** So much was due today that a second round comes before any new lesson. */
  isBacklog: boolean;
  /** The second round a backlog asks for today, beyond what is left of the first. */
  second: number;
  /** The size of another round, should the learner want one. */
  another: number;
}

export function todayRound({ due, answered, graded, size }: RecallDay): Round {
  if (size === null) return { left: due, rest: 0, isDone: answered > 0 && !due, isBacklog: false, second: 0, another: 0 };
  const left = Math.min(due, Math.max(0, size - answered));
  const rest = due - left;
  // Decided on the day's load, what was due this morning, so answering doesn't talk the second round away.
  const isBacklog = due + answered + graded > BACKLOG_ROUNDS * size;
  const second = isBacklog ? Math.min(rest, Math.max(0, 2 * size - answered - left)) : 0;
  return { left, rest, isDone: answered > 0 && !left && !second, isBacklog, second, another: Math.min(rest, size) };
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
  next: NextStep | null;
  /** What was finished today, in the order it was done. A lesson or a checkpoint among it was the day's one, so the plan holds no other. */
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

/** A new lesson's Learn adds moves to Recall; a backlog holds those back, and nothing else. */
const isHeldBack = ({ round, next }: TodayInput) => round.isBacklog && next?.kind === 'lesson' && next.step === 'learn';

/**
 * A lesson left between its Learn and its Drill today: it comes first, Recall round or backlog,
 * because it is a minute and the line is fresh. A Drill whose Learn was an earlier day is just the
 * next lesson.
 */
const isHalfDone = (next: NextStep | null) => next?.kind === 'lesson' && next.step === 'drill' && next.isLearnedToday;

const hasFinished = (input: TodayInput) => input.done.some((d) => d.kind !== 'round');

const isPlanned = (input: TodayInput) => !!input.next && !isHeldBack(input) && (!hasFinished(input) || isHalfDone(input.next));

/**
 * The course's next thing when today's plan leaves it out: a backlog holds a new lesson back, or
 * the day's lesson is already done. Home offers it quietly, so a keen learner still goes on.
 */
export function later(input: TodayInput): { next: NextStep; why: 'backlog' | 'done' } | null {
  if (!input.next || isPlanned(input)) return null;
  return { next: input.next, why: isHeldBack(input) ? 'backlog' : 'done' };
}

export function headline(input: TodayInput) {
  const { round, next } = input;
  const planned = isPlanned(input) ? next : null;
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
  const plan = after === 'lesson' ? todayPlan({ ...input, next: null }) : todayPlan(input);
  return plan.find((p) => after !== 'round' || p.kind !== 'round')?.href ?? '/';
}

/**
 * Where a finished lesson or checkpoint hands on: the day's lesson is done, so to what is left of
 * today's Recall, else "Done for today"; the course's next thing (`path`) stays one tap away.
 * `input` holds the round as it will be once the session's own moves are graded.
 */
export function afterLesson(input: TodayInput, path: { href: string; label: string } | null) {
  const item = todayPlan({ ...input, next: null })[0];
  const primary = item ? { href: todayNextHref('lesson'), label: planAction(item).label, reload: true } : DONE_FOR_TODAY;
  return { ...primary, ...(path ? { also: path } : {}) };
}

/** What is left to do today, in order: the Recall round and a backlog's second, then the day's lesson. A half-done lesson comes first. */
export function todayPlan(input: TodayInput): PlanItem[] {
  const { round, dueCourses, next } = input;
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
  if (next && isPlanned(input)) {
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

/** Why a backlog gave today a second round, or moved the next lesson out of the plan. */
export function backlogNote(input: TodayInput) {
  if (!input.round.second && !isHeldBack(input)) return null;
  return `${input.round.left + input.round.rest} moves are due, so Recall comes before anything new today.`;
}

/**
 * Today's Recall rounds already played, from the times of today's Recall answers: each full round
 * of the learner's size, and a last short one when it emptied what was due.
 */
export function roundsDone(day: RecallDay, answeredAt: number[]): Tick[] {
  const { size } = day;
  if (size === null) return todayRound(day).isDone ? [{ kind: 'round', title: firstRound(day.answered), sub: 'Every due move', at: answeredAt[day.answered - 1], isExtra: false }] : [];
  const isBacklog = todayRound(day).isBacklog;
  const rounds: Tick[] = [];
  for (let from = 0; from < day.answered; from += size) {
    const moves = Math.min(size, day.answered - from);
    if (moves < size && day.due) break;
    const nth = rounds.length;
    const isSecond = nth === 1 && isBacklog;
    rounds.push({
      kind: 'round',
      title: nth === 0 ? firstRound(moves) : isSecond ? secondRound(moves) : anotherRound(moves),
      sub: nth === 0 ? 'Today’s round' : isSecond ? CATCHING_UP : 'An extra round',
      at: answeredAt[from + moves - 1],
      isExtra: nth > 0 && !isSecond,
    });
  }
  return rounds;
}

/** A lesson or checkpoint the learner's path finished today, as its ticked item. */
export function pathDone(courseName: string, finish: PathFinish): Tick {
  const at = finish.at.getTime();
  if (finish.kind === 'checkpoint') return { kind: 'checkpoint', title: finish.name, sub: `Passed · ${courseName}`, at, isExtra: false };
  return { kind: 'lesson', title: finish.name, sub: `Lesson · ${courseName}, chapter ${finish.chapter}`, at, isExtra: false };
}

/** Today's ticks in the order they were done. The first lesson or checkpoint finished was the day's one; any after it was an extra. */
export function dayDone(rounds: Tick[], path: Tick[]): Tick[] {
  const byTime = (a: Tick, b: Tick) => a.at - b.at;
  const lessons = [...path].sort(byTime).map((d, i) => ({ ...d, isExtra: i > 0 }));
  return [...rounds, ...lessons].sort(byTime);
}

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
 * What Home's board picture says about the course's next thing: the plan's next unticked item, or
 * once the day is clear, what tomorrow starts with. `isTomorrow` when it names tomorrow.
 */
export function boardCaption(input: TodayInput) {
  const first = todayPlan(input)[0];
  if (first) return { lead: `Next: ${first.title}`, isTomorrow: false };
  return input.next ? { lead: `Up next tomorrow: ${nextWhere(input.next)}`, isTomorrow: true } : null;
}

/** The plan once a Recall round of `asked` moves is over: what its end screen hands on to. */
export function afterRound(input: TodayInput, asked: number, day: RecallDay): PlanItem[] {
  const round = todayRound({ ...day, due: Math.max(0, day.due - asked), answered: day.answered + asked });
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
