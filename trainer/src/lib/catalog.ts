import 'server-only';
import { getCatalog, getOpening } from './content';
import { chapters, courseProgress, type LineProgress } from './course';
import type { LessonDays } from './units';
import type { Colour, OpeningSummary } from './types';

/* Which openings the trainer leads with. Everything else the build ships still appears, after
   these, so adding an opening stays data-only. */
const FEATURED = ['london', 'jobava', 'scandinavian', 'carokann', 'french', 'sicilian', 'queensgambit', 'slav', 'vienna', 'ruylopez', 'italian', 'kid'];

export function courses() {
  const all = getCatalog().openings;
  const rank = (o: OpeningSummary) => {
    const i = FEATURED.indexOf(o.id);
    return i < 0 ? FEATURED.length : i;
  };
  return [...all].sort((a, b) => rank(a) - rank(b));
}

export function isFeatured(id: string) {
  return FEATURED.includes(id);
}

/** The trap courses, the Fried Liver first: it's the deepest of them. */
const TRAPS_FIRST = ['friedliver'];

export function trapCourses() {
  const rank = (id: string) => {
    const i = TRAPS_FIRST.indexOf(id);
    return i < 0 ? TRAPS_FIRST.length : i;
  };
  return getCatalog()
    .openings.filter((o) => o.section === 'traps')
    .sort((a, b) => rank(a.id) - rank(b.id));
}

/** Opening progress for a card: course progress plus the board to show on it. Pass the learner's
    `days` wherever the card's next step is offered, so it agrees with the course page. */
export function courseCard(o: OpeningSummary, byLine: Map<string, LineProgress> | undefined, days?: LessonDays) {
  const op = getOpening(o.id);
  const chs = chapters(op);
  const progress = courseProgress(op, byLine ?? new Map(), days);
  const first = op.lines[0];
  // The position the opening is named for: a few moves in, before the lines part ways.
  const hero = first.plies[Math.min(first.plies.length - 1, o.orientation === 'white' ? 5 : 6)];
  return { summary: o, chapters: chs, progress, hero };
}

export function sideLabel(side: Colour) {
  return side === 'white' ? 'You play White' : 'You play Black';
}
