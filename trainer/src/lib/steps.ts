import 'server-only';
import { alternativesAt, lineSide, otherChapterMoves, toMove, turnOf, type Alternative, type ChapterMove } from './course';
import type { Line, Opening } from './types';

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
