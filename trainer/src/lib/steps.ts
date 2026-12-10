import 'server-only';
import type { Alternative } from '@/components/session/LineSession';
import { STEP_INFO, alternativesAt, chapters, lineSide, otherChapterMoves, sidelineLine, toMove, turnOf, type ChapterMove, type LineProgress, type StepKind } from './course';
import { checkpointHref, coursePath, walkPath, type LessonDays } from './units';
import type { Line, Opening } from './types';

/** An end screen's way on. `isToday` is false when the path has nothing more for today: the course is
    done, or all that is left is a checkpoint best taken tomorrow. */
export interface NextLink {
  href: string;
  label: string;
  isToday: boolean;
}

/**
 * Where the button at the end of a passed step goes. Learn hands on to the chapter's Drill and a
 * Test to its Quiz; a Drill or a Quiz to the path's next thing, as if this step were already saved,
 * so the button agrees with the course page once it is.
 */
export function nextAfter(op: Opening, slug: string, step: StepKind, byLine: Map<string, LineProgress>, days?: LessonDays): NextLink {
  if (sidelineLine(op, slug)) {
    return step === 'learn'
      ? { href: `/openings/${op.id}/${slug}/drill`, label: `Next: ${STEP_INFO.drill.label}`, isToday: true }
      : { href: `/openings/${op.id}#sidelines`, label: 'Back to sidelines', isToday: true };
  }
  if (step === 'learn') return { href: `/openings/${op.id}/${slug}/drill`, label: 'Play it back from memory', isToday: true };
  if (step === 'recall') return { href: `/openings/${op.id}/${slug}/quiz`, label: `Next: ${STEP_INFO.quiz.label}`, isToday: true };
  const now = new Date().toISOString();
  const row = byLine.get(slug) ?? noProgress(slug);
  const saved =
    step === 'drill'
      ? { ...row, learned_at: row.learned_at ?? now, drilled_at: row.drilled_at ?? now }
      : { ...row, quizzed_at: row.quizzed_at ?? now };
  return pathNext(op, new Map(byLine).set(slug, saved), days, slug);
}

/** The path's next thing as an end screen's button; `from` is the chapter the session was. */
export function pathNext(op: Opening, byLine: Map<string, LineProgress>, days?: LessonDays, from?: string): NextLink {
  const { units, next } = walkPath(op.id, coursePath(op.progression.stages, chapters(op)), byLine, days);
  if (!next) return { href: `/openings/${op.id}`, label: 'Finish course', isToday: false };
  if (next.kind === 'checkpoint') {
    const waits = units.some((u) => u.checkpoint === 'tomorrow' && checkpointHref(op.id, u.unit) === next.href);
    return { href: next.href, label: `Next: ${next.name}`, isToday: !waits };
  }
  if (next.slug === from) return { href: next.href, label: `Next: ${STEP_INFO[next.step].label}`, isToday: true };
  return { href: next.href, label: `Next: chapter ${op.lines.findIndex((l) => l.slug === next.slug) + 1}`, isToday: true };
}

export const noProgress = (slug: string): LineProgress => ({
  line_slug: slug,
  learned_at: null,
  drilled_at: null,
  recalled_at: null,
  quizzed_at: null,
  quiz_best: null,
  clean_runs: 0,
  runs: 0,
});

/** What a line session needs to answer a move that isn't the line's: authored alternatives and other chapters' moves. */
export function lineHelp(op: Opening, line: Line) {
  const side = turnOf(lineSide(op, line));
  const alternatives: Record<number, Alternative[]> = {};
  const repertoire: Record<number, ChapterMove[]> = {};
  line.plies.forEach((p, i) => {
    if (toMove(p) !== side) return;
    const others = otherChapterMoves(op, line, i);
    if (others.length) repertoire[i] = others;
    const alts = alternativesAt(op, line, i)
      .filter((b) => b.plies[0].from && b.plies[0].to)
      .map((b) => ({ san: b.plies[0].num, from: b.plies[0].from!, to: b.plies[0].to!, sev: b.sev, why: b.why, name: b.name }));
    if (alts.length) alternatives[i] = alts;
  });
  return { alternatives, repertoire };
}

export function shuffled<T>(items: T[]) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
