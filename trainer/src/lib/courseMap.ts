import { lineSide, positionKey, sidelineHref, turnOf, variationOf } from './course.ts';
import type { ClubIndex } from './repertoire.ts';
import { THIN } from './spar.ts';
import type { Colour, Opening, Ply, Turn } from './types.ts';

/* The course page's map: the chapters drawn as a tree of the moves where they part, found by
   grouping their move lists on a shared start (SAN strings only, nothing is played out). A chapter
   that carries on from another one's last move hangs below it. The board beside it shows the
   chapters' own shipped positions, so every move on the map can be looked at. Pure, so tests/courseMap.test.ts
   drives it against the real compiled courses. */

export interface MapMove {
  /** As on a scoresheet: the branch's first move numbered, then every White move. */
  label: string;
  /** Where the move sits in a chapter's plies: the same index in every chapter that plays it. */
  ply: number;
  /** The chapters (indexes into the course's lines) that play it, in course order. */
  lines: number[];
}

/** The split under a branch: whose move picks between its branches, and at which move number. */
export interface MapFork {
  side: Turn;
  move: number;
  chooser: 'you' | 'them' | null;
}

export interface MapBranch {
  /** The moves from the fork above. */
  moves: MapMove[];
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
  /** Null unless more than one branch leaves the end of this one. */
  fork: MapFork | null;
}

/** One chapter's positions, start to end, for the map's board to step through. */
export interface MapLine {
  slug: string;
  side: Colour;
  plies: MapStop[];
}

interface MapStop {
  fen: string;
  from: string | null;
  to: string | null;
  san: string;
  /** "3...Bf5"; empty on the starting position. */
  num: string;
  /** The variation the position is in, as the Lichess openings dataset names it. */
  variation: string | null;
}

interface Node {
  ply: Ply;
  depth: number;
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
  const root: Node = { ply: op.lines[0].plies[0], depth: 0, children: new Map(), chapters: [], under: [] };
  op.lines.forEach((line, index) => {
    let node = root;
    node.under.push(index);
    for (const [k, ply] of line.plies.entries()) {
      if (k === 0) continue;
      let next = node.children.get(ply.san);
      if (!next) {
        next = { ply, depth: k, children: new Map(), chapters: [], under: [] };
        node.children.set(ply.san, next);
      }
      next.under.push(index);
      node = next;
    }
    node.chapters.push(index);
  });

  // Whether the chapters through a set of moves are all taught from the chair that plays them.
  const chooserOf = (under: number[], turn: Turn) => {
    const sides = new Set(under.map((i) => turnOf(lineSide(op, op.lines[i]))));
    return sides.size > 1 ? null : sides.has(turn) ? 'you' : 'them';
  };
  const shares = (at: Node) => {
    const counts = club?.get(positionKey(at.ply));
    if (!counts) return null;
    const total = [...counts.values()].reduce((a, b) => a + b, 0);
    if (total < THIN) return null;
    return (san: string) => ((counts.get(bare(san)) ?? 0) / total) * 100;
  };

  const forkAt = (kids: Node[]): MapFork | null => {
    if (kids.length < 2) return null;
    const side = kids[0].ply.turn;
    return { side, move: parseInt(kids[0].ply.num, 10), chooser: chooserOf(kids.flatMap((k) => k.under), side) };
  };

  const branch = (fork: Node, first: Node): MapBranch => {
    const run = [first];
    let end = first;
    while (!end.chapters.length && end.children.size === 1) {
      end = [...end.children.values()][0];
      run.push(end);
    }
    const chooser = chooserOf(first.under, first.ply.turn);
    const share = chooser === 'them' ? shares(fork) : null;
    const kids = order([...end.children.values()]);
    const below = kids.map((child) => branch(end, child));
    const after = shares(end);
    const theirs = below.length > 0 && below.every((b) => b.chooser === 'them');
    return {
      moves: scoresheet(run.map((n) => n.ply)).map((label, i) => ({ label, ply: run[i].depth, lines: run[i].under })),
      chooser,
      club: share ? tenth(share(first.ply.san)) : null,
      chapters: end.chapters,
      branches: below,
      elsewhere: theirs && after ? tenth(Math.max(0, 100 - kids.reduce((n, c) => n + after(c.ply.san), 0))) : null,
      fork: forkAt(kids),
    };
  };

  // The children of a node, in the order of the first chapter each leads to.
  const order = (nodes: Node[]) => nodes.sort((a, b) => a.under[0] - b.under[0]);

  const firsts = order([...root.children.values()]);
  if (firsts.length === 1 && !root.chapters.length) return branch(root, firsts[0]);
  return {
    moves: [],
    chooser: null,
    club: null,
    chapters: root.chapters,
    branches: firsts.map((c) => branch(root, c)),
    elsewhere: null,
    fork: forkAt(firsts),
  };
}

/** Where a chapter parts from the rest: the opponent's move it starts from. */
export interface ChapterStart {
  label: string;
  /** The ply index of that move in the chapter. */
  ply: number;
  /** Its club share, as on the map. */
  club: number | null;
}

/** Each chapter's start (by index into the course's lines): the last move the opponent picks on the way down the map to it. */
export function chapterStarts(map: MapBranch) {
  const out = new Map<number, ChapterStart>();
  const walk = (b: MapBranch, above: ChapterStart | null) => {
    const here = b.chooser === 'them' && b.moves.length ? { label: b.moves[0].label, ply: b.moves[0].ply, club: b.club } : above;
    if (here) for (const ch of b.chapters) out.set(ch, here);
    for (const c of b.branches) walk(c, here);
  };
  walk(map, null);
  return out;
}

export function mapLines(op: Opening): MapLine[] {
  return op.lines.map((line) => ({
    slug: line.slug,
    side: lineSide(op, line),
    plies: line.plies.map((p) => ({
      fen: p.fen,
      from: p.from,
      to: p.to,
      san: p.san,
      num: p.num,
      variation: variationOf(op, p.nm)?.name ?? null,
    })),
  }));
}

/** A position on the map for the URL: the chapter's slug and the ply, "<slug>.<ply>". */
export function mapAtParam(line: Pick<MapLine, 'slug'>, ply: number) {
  return `${line.slug}.${ply}`;
}

/** A chapter opened in the course page's Full map, at its last position. */
export function chapterOnMap(courseId: string, line: { slug: string; plies: unknown[] }) {
  return `/openings/${courseId}?tab=map&at=${mapAtParam(line, line.plies.length - 1)}&open=1`;
}

/** A Recall card's lesson on its course page: a chapter opened in the Full map at the card, a sideline's row opened in When they leave. */
export function lessonOnPage(courseId: string, where: { slug: string; chapter: number | null; ply: number }) {
  return where.chapter === null ? sidelineHref(courseId, where.slug) : `/openings/${courseId}?tab=map&at=${mapAtParam(where, where.ply)}&open=1`;
}

/** The position an ?at= names, or null when it names none of these chapters' plies. */
export function mapAt(at: string | null, lines: MapLine[]) {
  const dot = at?.lastIndexOf('.') ?? -1;
  if (!at || dot < 0) return null;
  const line = lines.findIndex((l) => l.slug === at.slice(0, dot));
  const ply = Number(at.slice(dot + 1));
  return line >= 0 && Number.isInteger(ply) && ply >= 0 && ply < lines[line].plies.length ? { line, ply } : null;
}
