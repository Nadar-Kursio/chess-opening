import { STEP_INFO, type StepKind } from './course.ts';
import { CHECKPOINT_QUIZ } from './units.ts';

/* Home's Today plan: what is left of today's Recall round, then the next lesson, with the headline
   that says it in one sentence. Every end screen hands on to the plan's next item, so the plan and
   the round maths live here, pure, and tests/today.test.ts pins them down. */

/** Seconds a Recall question takes, replay included: for time estimates only. */
const RECALL_SECONDS = 12;
/** Seconds per ply a lesson takes: Learn walks the whole line, Drill plays the learner's own moves back. */
const LESSON_SECONDS = 6;
/** What is due passes this many rounds, and new lessons wait while Recall catches up. */
export const BACKLOG_ROUNDS = 3;

export const minutesFor = (seconds: number) => Math.max(1, Math.round(seconds / 60));
export const recallMinutes = (moves: number) => minutesFor(moves * RECALL_SECONDS);

/** A chapter step's length in minutes: a lesson (Learn then Drill) or one of its later steps. */
export function stepMinutes(step: StepKind, line: { plies: number; yourMoves: number }) {
  return minutesFor(((step === 'learn' ? line.plies : 0) + line.yourMoves) * LESSON_SECONDS);
}

/** A checkpoint's length in minutes: the learner's moves in each line it still asks, and its quizzes' positions. */
export function checkpointMinutes(lines: number[], quizzes: number) {
  return minutesFor(lines.reduce((n, moves) => n + moves, 0) * LESSON_SECONDS + quizzes * CHECKPOINT_QUIZ * RECALL_SECONDS);
}

const ROUND_NAME: Record<number, string> = { 10: 'Light', 20: 'Regular', 40: 'Keen' };

/** How a daily round size reads in a picker: its name and what it costs a day. */
export function roundChoice(size: number | null) {
  return size === null ? { label: 'All', note: 'every due move' } : { label: ROUND_NAME[size] ?? `${size} moves`, note: `${size} moves, ${recallMinutes(size)} min` };
}

export interface RecallDay {
  /** Moves due by the end of the learner's day. */
  due: number;
  /** Recall answers already given today. */
  answered: number;
  /** The daily round the learner chose; null is everything due. */
  size: number | null;
}

export interface Round {
  /** What is left of today's round. */
  left: number;
  /** Due beyond today's round: it waits for the next rounds. */
  rest: number;
  /** Today's round was played and nothing of it is left. */
  isDone: boolean;
  /** So much is due that a second round comes before any new lesson. */
  isBacklog: boolean;
  /** The second round a backlog asks for today, beyond what is left of the first. */
  second: number;
  /** The size of another round, should the learner want one. */
  another: number;
}

export function todayRound({ due, answered, size }: RecallDay): Round {
  if (size === null) return { left: due, rest: 0, isDone: answered > 0 && !due, isBacklog: false, second: 0, another: 0 };
  const left = Math.min(due, Math.max(0, size - answered));
  const rest = due - left;
  const isBacklog = due > BACKLOG_ROUNDS * size;
  return {
    left,
    rest,
    isDone: answered > 0 && !left,
    isBacklog,
    second: isBacklog ? Math.min(rest, Math.max(0, 2 * size - answered - left)) : 0,
    another: Math.min(rest, size),
  };
}

/** A course's next thing on its path, `courseProgress().next`, with what the Today plan says about it. */
export interface NextStep {
  courseId: string;
  courseName: string;
  kind: 'lesson' | 'checkpoint';
  /** Zero-based, as `Chapter.index`: the lesson's chapter, or the first chapter the checkpoint still asks. */
  chapter: number;
  /** The chapter's name, or the checkpoint's ("Foundation checkpoint"). */
  chapterName: string;
  step: StepKind;
  href: string;
  /** The gold button's words for it. */
  label: string;
  minutes: number;
}

export function chapterHref(courseId: string, slug: string, step: StepKind) {
  return `/openings/${courseId}/${slug}/${step}`;
}

/** Where a chapter step is, the way a chip or a button names it: "Vienna Game, chapter 3 · Drill". */
export function stepWhere(courseName: string, chapter: number, step: StepKind) {
  return `${shortName(courseName)}, chapter ${chapter + 1}${step === 'learn' ? '' : ` · ${STEP_INFO[step].label}`}`;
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
  return `your ${next.step === 'learn' ? 'next ' : ''}${shortName(next.courseName)} ${STEP_NOUN[next.step]}`;
}

/** A new lesson's Learn adds moves to Recall; a backlog holds those back, and nothing else. */
const isHeldBack = ({ round, next }: TodayInput) => round.isBacklog && next?.kind === 'lesson' && next.step === 'learn';

export function headline(input: TodayInput) {
  const { round, next } = input;
  const plan = todayPlan(input);
  const moves = (n: number) => `${countWord(n)} ${n === 1 ? 'move' : 'moves'} to recall`;
  const then = round.second ? 'then a second round' : next && !isHeldBack(input) ? `then ${stepPhrase(next)}` : '';
  if (round.left) return `${moves(round.left)}${then ? `, ${then}` : ''}.`;
  if (round.second) return 'One more Recall round before anything new.';
  if (next && plan.length) return `Up next: ${stepPhrase(next)}.`;
  if (round.isDone || next) return 'Done for today.';
  return 'Every chapter is done and nothing is due.';
}

function list(names: string[]) {
  if (names.length <= 2) return names.join(' and ');
  return `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`;
}

const movesWord = (n: number) => `${n} ${n === 1 ? 'move' : 'moves'}`;

/** What is left to do today, in order: the Recall round, then the next lesson, or a second round instead. */
export function todayPlan(input: TodayInput): PlanItem[] {
  const { round, dueCourses, next } = input;
  const plan: PlanItem[] = [];
  if (round.left) {
    plan.push({
      kind: 'round',
      title: `Recall ${movesWord(round.left)}`,
      sub: `${list(dueCourses)}, most likely forgotten first`,
      href: '/recall/session',
      where: 'your Recall round',
      minutes: recallMinutes(round.left),
    });
  }
  if (round.second) {
    plan.push({
      kind: 'round',
      title: `A second round of ${movesWord(round.second)}`,
      sub: 'Catching up on what is due, most likely forgotten first',
      href: '/recall/session',
      where: 'a second Recall round',
      minutes: recallMinutes(round.second),
    });
  }
  if (next && !isHeldBack(input)) {
    plan.push({
      kind: next.kind === 'checkpoint' ? 'checkpoint' : next.step,
      title: next.chapterName,
      sub:
        next.kind === 'checkpoint'
          ? `Lines from memory and quiz positions · ${next.courseName}`
          : `${STEP_INFO[next.step].label} · ${next.courseName}, chapter ${next.chapter + 1}`,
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
  return `${input.round.left + input.round.rest} moves are due. New chapters add more, so Recall comes first today.`;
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
