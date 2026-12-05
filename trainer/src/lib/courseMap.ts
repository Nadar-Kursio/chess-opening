import { lineSide, positionKey, turnOf } from './course.ts';
import type { ClubIndex } from './repertoire.ts';
import { THIN } from './spar.ts';
import type { Opening, Ply } from './types.ts';

/* The course page's map: the chapters drawn as a tree of the moves where they part, found by
   grouping their move lists on a shared start (SAN strings only, nothing is played out). A chapter
   that carries on from another one's last move hangs below it. Pure, so tests/courseMap.test.ts
   drives it against the real compiled courses. */

export interface MapBranch {
  /** The moves from the fork above, as a scoresheet: the first one numbered, then every White move. */
  moves: string[];
  /** Who picks the branch's first move: the learner, the opponent, or null where the chapters below
      are taught from both chairs (a trap course). */
  chooser: 'you' | 'them' | null;
  /** Of the club games reaching the fork, the percent that play this branch's first move. Null where
      the course has no club numbers for the fork, or too few games reach it to mean anything. */
  club: number | null;
  /** The chapters (indexes into the course's lines) whose moves end here. */
  chapters: number[];
  branches: MapBranch[];
  /** Of the club games reaching this branch's last position, the percent whose next move is none of
      the branches below. Null unless the opponent picks there and the course has numbers for it. */
  elsewhere: number | null;
}

interface Node {
  ply: Ply;
  children: Map<string, Node>;
  chapters: number[];
  /** The chapters whose lines pass through or end here, in course order. */
  under: number[];
}

const bare = (san: string) => san.replace(/[+#?!]+$/, '');
const tenth = (n: number) => Math.round(n * 10) / 10;

/** A run of plies as a scoresheet: "1...d5 2.Bf4 Nf6", each White move and the first one numbered. */
export function scoresheet(plies: Pick<Ply, 'num' | 'san' | 'turn'>[]) {
  return plies.map((p, i) => (i === 0 || p.turn === 'w' ? p.num : p.san));
}

export function courseMap(op: Opening, club: ClubIndex | null): MapBranch {
  const root: Node = { ply: op.lines[0].plies[0], children: new Map(), chapters: [], under: [] };
  op.lines.forEach((line, index) => {
    let node = root;
    node.under.push(index);
    for (const ply of line.plies.slice(1)) {
      let next = node.children.get(ply.san);
      if (!next) {
        next = { ply, children: new Map(), chapters: [], under: [] };
        node.children.set(ply.san, next);
      }
      next.under.push(index);
      node = next;
    }
    node.chapters.push(index);
  });

  const sides = (n: Node) => new Set(n.under.map((i) => turnOf(lineSide(op, op.lines[i]))));
  const shares = (at: Node) => {
    const counts = club?.get(positionKey(at.ply));
    if (!counts) return null;
    const total = [...counts.values()].reduce((a, b) => a + b, 0);
    if (total < THIN) return null;
    return (san: string) => ((counts.get(bare(san)) ?? 0) / total) * 100;
  };

  const branch = (fork: Node, first: Node): MapBranch => {
    const run = [first];
    let end = first;
    while (!end.chapters.length && end.children.size === 1) {
      end = [...end.children.values()][0];
      run.push(end);
    }
    const mover = sides(first);
    const chooser = mover.size > 1 ? null : mover.has(first.ply.turn) ? 'you' : 'them';
    const share = chooser === 'them' ? shares(fork) : null;
    const kids = order([...end.children.values()]);
    const below = kids.map((child) => branch(end, child));
    const after = shares(end);
    const theirs = below.length > 0 && below.every((b) => b.chooser === 'them');
    return {
      moves: scoresheet(run.map((n) => n.ply)),
      chooser,
      club: share ? tenth(share(first.ply.san)) : null,
      chapters: end.chapters,
      branches: below,
      elsewhere: theirs && after ? tenth(Math.max(0, 100 - kids.reduce((n, c) => n + after(c.ply.san), 0))) : null,
    };
  };

  // The children of a node, in the order of the first chapter each leads to.
  const order = (nodes: Node[]) => nodes.sort((a, b) => a.under[0] - b.under[0]);

  const firsts = order([...root.children.values()]);
  if (firsts.length === 1 && !root.chapters.length) return branch(root, firsts[0]);
  return { moves: [], chooser: null, club: null, chapters: root.chapters, branches: firsts.map((c) => branch(root, c)), elsewhere: null };
}
