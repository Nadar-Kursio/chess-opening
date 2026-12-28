import { crownName, type CrownLevel } from './crowns.ts';
import type { Grade } from './engineView.ts';
import { RANKS } from './xp.ts';

/* Hop, the knight who keeps every learner company: how he grows with rank, and the few things he
   says. He only ever says something true, built from the event in front of him, and only when it is
   worth saying; otherwise he reacts and stays quiet. Pure, so tests/mascots.test.ts can check the
   mapping and run every line through the prose rules. The drawing is components/mascot/Hop.tsx. */

export const HOP = 'Hop';

/** What Hop is doing. Each has a real trigger; `idle` is the rest of the time. */
export type HopState = 'idle' | 'watching' | 'found' | 'wince' | 'crown' | 'levelup' | 'drowsy' | 'ready';

const FOUND: (Grade | null | undefined)[] = ['correct', 'repertoire'];
const MISSED: (Grade | null | undefined)[] = ['inaccuracy', 'blunder', 'wrong'];

/**
 * Hop beside the coach's words: watching while the board waits for the learner's move, pleased with
 * a move the course teaches, wincing at a miss. `tone` is the session footer's (Frame.tsx).
 */
export function sessionHopState({ tone, grade }: { tone: string; grade?: Grade | null }): HopState {
  if (FOUND.includes(grade) || tone === 'good') return 'found';
  if (MISSED.includes(grade) || tone === 'bad') return 'wince';
  return tone === 'idle' ? 'watching' : 'idle';
}

/** Hop on Home: drowsy while today's Recall round waits, awake and ready once it is done. */
export function homeHopState(round: { left: number; isDone: boolean }): HopState {
  return round.left ? 'drowsy' : round.isDone ? 'ready' : 'idle';
}

export interface Evolution {
  id: 'foal' | 'squire' | 'armoured' | 'champion';
  stage: number;
  name: string;
  /** The first rank, as an index into RANKS, this evolution holds from. */
  rank: number;
  /** What reaching it gives him, as a sentence ends: "Hop gets a felt saddle cloth and a bridle." */
  gain: string | null;
}

/** Four evolutions across the twelve ranks: the first comes early, the last with the first FIDE title. */
export const EVOLUTIONS: Evolution[] = [
  { id: 'foal', stage: 0, name: 'Foal', rank: 0, gain: null },
  { id: 'squire', stage: 1, name: 'Squire', rank: 2, gain: 'a felt saddle cloth and a bridle' },
  { id: 'armoured', stage: 2, name: 'Knight in armour', rank: 5, gain: 'a face plate, a breastplate and a plume' },
  { id: 'champion', stage: 3, name: 'Champion', rank: 8, gain: 'a crown, a chequered cloth and his own banner' },
];

/** The level an evolution starts at. */
export const evolutionLevel = (e: Evolution) => RANKS[e.rank].from;

export function evolutionFor(level: number): Evolution {
  return EVOLUTIONS.reduce((at, e) => (level >= evolutionLevel(e) ? e : at), EVOLUTIONS[0]);
}

/** The evolution after the one `level` holds, or null once he is a Champion. */
export function nextEvolution(level: number): Evolution | null {
  return EVOLUTIONS[evolutionFor(level).stage + 1] ?? null;
}

/** "Hop is a squire now.", and with `withGain` what that gave him: "..., with a felt saddle cloth and a bridle." */
export const evolvedLine = (e: Evolution, withGain = false) =>
  `${HOP} is a ${e.name.toLowerCase()} now${withGain && e.gain ? `, with ${e.gain}` : ''}.`;

/** The evolution a level-up from `from` to `level` reached, or null when it stayed within one. */
export function evolvedAt(level: number, from: number): Evolution | null {
  const now = evolutionFor(level);
  return now.stage > evolutionFor(from).stage ? now : null;
}

/** "Squire at level 5: a felt saddle cloth and a bridle." The level-up card and Hop's page say what's next with it. */
export function nextEvolutionLine(level: number) {
  const next = nextEvolution(level);
  return next ? `Next: ${next.name} at level ${evolutionLevel(next)}, with ${next.gain}.` : 'Every evolution reached.';
}

/** The ranks an evolution spans, for the ladder: "Pawn and Knight", "Rook, Queen and King". */
export function evolutionRanks(e: Evolution) {
  const end = EVOLUTIONS[e.stage + 1]?.rank ?? RANKS.length;
  const names = RANKS.slice(e.rank, end).map((r) => r.name);
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
}

/** A short friendly line for each rank, shown on the ladder. */
export const RANK_LINES: string[] = [
  'Small steps, big plans.',
  'Hopping into the action.',
  'Seeing the long diagonals.',
  'Solid as a castle wall.',
  'Go anywhere you like.',
  'The whole board answers to you.',
  'Ready for league night.',
  'Titles in sight.',
  'Your first real title.',
  'Feared at every open.',
  'The title everyone dreams of.',
  'Nobody left to beat. Keep going anyway.',
];

/* ---------- what he says ---------- */

/** Something an end screen knows that Hop may remark on. */
export type HopFact =
  | { kind: 'crown'; level: CrownLevel; chapter: number; course: string }
  /** A checkpoint passed: its title ("Foundation checkpoint") and its part ("Part 2 of 3"), if in parts. */
  | { kind: 'checkpoint'; title: string; part: string | null }
  | { kind: 'best'; score: number }
  | { kind: 'streak'; days: number }
  /** A move Recall found again after `days` without seeing it. */
  | { kind: 'gap'; move: string; days: number }
  /** The session's longest run of first tries. */
  | { kind: 'run'; moves: number };

/** A run worth a word: the one that sets his mane alight. */
export const RUN_WORTH_SAYING = 10;
/** A gap worth a word: a week or more since Recall last showed the move. */
export const GAP_WORTH_SAYING = 7;

const ORDER: HopFact['kind'][] = ['crown', 'checkpoint', 'best', 'streak', 'gap', 'run'];

/** "the London System", and "the Elephant Trap" rather than "the The Elephant Trap". */
const theCourse = (name: string) => `the ${name.replace(/^the /i, '')}`;

/** The move a Recall round found after the longest time away, as a fact, if any was found after a gap. */
export function longestGap(answers: { move: string; hit: boolean; since: number | null }[]): HopFact[] {
  const found = answers.filter((a) => a.hit && a.since);
  if (!found.length) return [];
  const top = found.reduce((a, b) => (b.since! > a.since! ? b : a));
  return [{ kind: 'gap', move: top.move, days: top.since! }];
}

/** The line for one fact, or null when it isn't worth saying. */
export function factLine(f: HopFact): string | null {
  switch (f.kind) {
    case 'crown':
      return f.level ? `${crownName(f.level)} for chapter ${f.chapter} of ${theCourse(f.course)}.` : null;
    case 'checkpoint':
      return `The ${f.title.replace(/^the /i, '')}${f.part ? `, ${f.part.toLowerCase()}` : ''}: passed from memory.`;
    case 'best':
      return `${f.score} points. Your best Rush yet.`;
    case 'streak':
      return `Day ${f.days} in a row.`;
    case 'gap':
      return f.days >= GAP_WORTH_SAYING ? `${f.move} found again after ${f.days} days away.` : null;
    case 'run':
      return f.moves >= RUN_WORTH_SAYING ? `${f.moves} in a row without a slip.` : null;
  }
}

/** Hop's line for an end screen: the most notable fact worth saying, or null, and he keeps quiet. */
export function hopLine(facts: HopFact[]): string | null {
  const ranked = [...facts].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  for (const f of ranked) {
    const line = factLine(f);
    if (line) return line;
  }
  return null;
}
