import { STEP_INFO, type StepKind } from './course.ts';

/* Home's Today plan: what is due in Recall, the next chapter step, and a sparring game, with the
   headline that says it in one sentence. Pure, so tests/today.test.ts checks the wording. */

export interface NextStep {
  courseId: string;
  courseName: string;
  /** Zero-based, as `Chapter.index`. */
  chapter: number;
  chapterName: string;
  slug: string;
  step: StepKind;
}

export interface TodayInput {
  due: number;
  /** Names of the courses the due cards come from, most urgent first, each once. */
  dueCourses: string[];
  roundSize: number;
  next: NextStep | null;
  spar: { href: string; courseName: string; elo: [number, number] } | null;
}

export interface PlanItem {
  kind: 'recall' | StepKind | 'spar';
  title: string;
  sub: string;
  href: string;
  /** What the primary button says when this item comes first. */
  start: string;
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
const START: Record<StepKind, string> = { learn: 'Start learning', drill: 'Start the drill', recall: 'Start the test', quiz: 'Start the quiz' };

function stepPhrase(next: NextStep) {
  return `your ${next.step === 'learn' ? 'next ' : ''}${shortName(next.courseName)} ${STEP_NOUN[next.step]}`;
}

export function headline({ due, next, spar }: TodayInput) {
  const back = `${countWord(due)} ${due === 1 ? 'move is' : 'moves are'} due back`;
  if (due && next) return `${back}, then ${stepPhrase(next)}.`;
  if (due) return `${back}.`;
  if (next) return `Up next: ${stepPhrase(next)}.`;
  if (spar) return 'Every chapter is done. Time to spar.';
  return 'Every chapter is done and nothing is due.';
}

function list(names: string[]) {
  if (names.length <= 2) return names.join(' and ');
  return `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`;
}

/** At most three things, in the order they should be done. */
export function todayPlan({ due, dueCourses, roundSize, next, spar }: TodayInput): PlanItem[] {
  const plan: PlanItem[] = [];
  if (due) {
    plan.push({
      kind: 'recall',
      title: `Recall ${due} ${due === 1 ? 'move' : 'moves'}`,
      sub: `${list(dueCourses)}, most likely forgotten first${due > roundSize ? `. ${roundSize} a round` : ''}`,
      href: '/recall/session',
      start: 'Start Recall',
    });
  }
  if (next) {
    plan.push({
      kind: next.step,
      title: next.chapterName,
      sub: `${STEP_INFO[next.step].label} · ${next.courseName}, chapter ${next.chapter + 1}`,
      href: `/openings/${next.courseId}/${next.slug}/${next.step}`,
      start: START[next.step],
    });
  }
  if (spar) {
    plan.push({
      kind: 'spar',
      title: 'Spar a club opponent',
      sub: `Your ${spar.courseName} against what ${spar.elo[0]} to ${spar.elo[1]} rated Lichess players play`,
      href: spar.href,
      start: 'Start sparring',
    });
  }
  return plan;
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
