import type { Line, Mark, MoveScore, Ply, Severity } from './types.ts';

/* Presents the engine's numbers: the eval bar, the move marks, and what a wrong move scored. All of
   it was searched ahead of time and shipped; nothing here plays or judges a move. */

export const MARK_GLYPH: Record<Mark, string> = { brilliant: '!!', great: '!', inaccuracy: '?!', blunder: '??' };

type Score = Pick<Ply, 'ev' | 'mate'>;

/** Whether a course gets the eval bar and marks: every course whose plies carry scores, coaching file or not. */
export function hasScores(lines: Pick<Line, 'plies'>[]) {
  return lines.some((line) => line.plies.some((p) => p.ev !== undefined || p.mate !== undefined));
}

/** White's score, as a player reads it. */
export function evalText({ ev, mate }: Score) {
  if (mate === 0) return '#';
  if (mate !== undefined) return `${mate > 0 ? '' : '−'}M${Math.abs(mate)}`;
  const value = ev ?? 0;
  return `${value > 0 ? '+' : value < 0 ? '−' : ''}${(Math.abs(value) / 100).toFixed(2)}`;
}

/** The same score for the width of the bar: one decimal, none once it reaches ten. */
export function evalBarText({ ev, mate }: Score) {
  if (mate !== undefined) return evalText({ ev, mate });
  const pawns = Math.abs(ev ?? 0) / 100;
  const shown = pawns >= 9.95 ? pawns.toFixed(0) : pawns.toFixed(1);
  if (Number(shown) === 0) return shown;
  return `${(ev ?? 0) > 0 ? '+' : '−'}${shown}`;
}

/** White's share of the bar: the gap between +0.2 and +0.8 shows, and the gap between +8 and +12 doesn't. */
export function evalShare({ ev, mate }: Score) {
  if (mate !== undefined) return (mate === 0 ? (ev ?? 0) >= 0 : mate > 0) ? 100 : 0;
  return 100 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, ev ?? 0))));
}

export interface Verdict extends Score {
  from: string;
  to: string;
  san: string;
  sev: 'good' | 'inaccuracy' | 'blunder';
  glyph: string;
}

const SEVERITIES: Record<MoveScore[2], Verdict['sev']> = { g: 'good', i: 'inaccuracy', b: 'blunder' };
const AUTHORED: Record<Severity, Verdict['sev']> = { playable: 'good', inaccuracy: 'inaccuracy', blunder: 'blunder' };

/** What the engine made of a move the learner tried. An authored severity for the same move outranks it. */
export function verdictOf(position: Pick<Ply, 'verdicts'>, from: string, to: string, authored?: Severity): Verdict | null {
  const scored = position.verdicts?.[from + to];
  if (!scored) return null;
  const [san, ev, code, mate] = scored;
  const sev = authored ? AUTHORED[authored] : SEVERITIES[code];
  return { from, to, san, ev, mate, sev, glyph: sev === 'good' ? '' : MARK_GLYPH[sev] };
}

/** The coach's words for it. `num` is any move from the same turn ("6.Qb3"), for its number. Given the
    course's move, the text sets its score beside this one's: both come from the same search, so the two
    compare. The course move is named only when `course.num` is passed, for a session that already shows it. */
export function verdictWords(
  v: Verdict,
  position: Pick<Ply, 'ev' | 'mate' | 'verdicts'>,
  num: string,
  course?: { from: string; to: string; num?: string } | null,
) {
  const prefix = num.match(/^\d+\.+/)?.[0] ?? '';
  const theirs = course ? position.verdicts?.[course.from + course.to] : undefined;
  const against = theirs ? `${evalText({ ev: theirs[1], mate: theirs[3] })} for ${course?.num ?? 'the course move'}` : null;
  if (v.sev === 'good') {
    return {
      title: `${prefix}${v.san} is a good move too`,
      text: against
        ? `The engine has it at ${evalText(v)}, against ${against}. The course plays something else here.`
        : `The engine has it at ${evalText(v)}. The course plays something else here.`,
    };
  }
  if (against) return { title: `${prefix}${v.san}${v.glyph}`, text: `The engine has it at ${evalText(v)}, against ${against}.` };
  const before = position.ev !== undefined ? `from ${evalText(position)} ` : '';
  return { title: `${prefix}${v.san}${v.glyph}`, text: `That takes the score ${before}to ${evalText(v)}.` };
}

/** How a move the learner tried is graded, in the words they read. Past the course's own move the
    grade is the shipped verdict's band (marks.py's: within half a pawn of the engine's best is fine,
    then an inaccuracy, and three pawns or more a blunder); without a verdict it is only "not the
    course move". `repertoire` is another chapter's move from the same position. */
export type Grade = 'correct' | 'repertoire' | 'fine' | 'inaccuracy' | 'blunder' | 'wrong';

export const GRADE_LABEL: Record<Grade, string> = {
  correct: 'Correct',
  repertoire: 'In your repertoire',
  fine: 'Fine, not the course move',
  inaccuracy: 'Inaccuracy',
  blunder: 'Blunder',
  wrong: 'Not the course move',
};

export function gradeOf(v: Verdict | null): Grade {
  return !v ? 'wrong' : v.sev === 'good' ? 'fine' : v.sev;
}
