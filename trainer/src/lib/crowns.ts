import { dayName } from './dueDays.ts';

/* A chapter's crown: memory earned over time, apart from the steps that finish the chapter. Each
   move earns a level by being found again after a gap in calendar days: bronze on a later day, silver
   7 or more days later, gold 21 or more, each gap counted from the answer before in any session (or
   from the Learn that added the move). A miss sends the move back to the start, and the chapter wears
   its weakest move's level. Overdue moves keep their level: the crown only says when to come back.
   Pure, so tests/crowns.test.ts checks the rules. */

export type CrownLevel = 0 | 1 | 2 | 3;
export const GOLD = 3;

export const LEVELS = [
  { name: 'Bronze', days: 1, gap: 'on a later day' },
  { name: 'Silver', days: 7, gap: '7 or more days later' },
  { name: 'Gold', days: 21, gap: '21 or more days later' },
] as const;

const DAY_MS = 86_400_000;

/** A move's history from the deck: its card and its graded answers in `review_log`. */
export interface MoveHistory {
  /** When Learn (or the first answer) put the card in the deck. */
  added: Date;
  /** When Recall asks it next. */
  due: Date;
  /** Graded answers; found is a rating of 2 or more (Hard or Good), a miss is 1 (Again). */
  answers: { at: Date; found: boolean }[];
}

export interface Crown {
  learned: boolean;
  level: CrownLevel;
  /** Distinct moves the chapter asks. */
  moves: number;
  /** Moves already at the next level (at gold, every move). */
  ready: number;
  /** Moves Recall asks by the end of today. */
  due: number;
  /** Learner days from today to the next check: 0 when something is due today; null with no cards. */
  next: number | null;
  /** Learner days from today until the next level, if every move below it is found when it's due; null when that won't earn it. */
  earnIn: number | null;
}

/** Numbers each instant by its date in the learner's timezone, so gaps are counted in calendar days. */
export function learnerDays(tz: string) {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' });
  return (at: Date) => Date.parse(`${fmt.format(at)}T00:00:00Z`) / DAY_MS;
}

/** The level a gap of this many days earns. */
export function levelFor(gap: number): CrownLevel {
  return LEVELS.reduce<CrownLevel>((l, x, i) => (gap >= x.days ? ((i + 1) as CrownLevel) : l), 0);
}

/**
 * The longest gap, in learner days, a move was found across since its last miss, and the day of its
 * last answer (or of its Learn). Answers from before the card was added, as after a course reset, don't count.
 */
export function moveGap(m: MoveHistory, day: (at: Date) => number) {
  const answers = m.answers.filter((a) => a.at >= m.added).sort((a, b) => a.at.getTime() - b.at.getTime());
  let last = day(m.added);
  let gap = 0;
  for (const a of answers) {
    const d = day(a.at);
    gap = a.found ? Math.max(gap, d - last) : 0;
    last = d;
  }
  return { gap, last };
}

/**
 * The crown for one chapter. `keys` are the positions its Learn introduces and `moves` the learner's
 * history by position; `now` sets which learner day is today.
 */
export function crownOf(learned: boolean, keys: string[], moves: Map<string, MoveHistory>, tz: string, now: Date): Crown {
  const unique = [...new Set(keys)];
  const none: Crown = { learned, level: 0, moves: unique.length, ready: 0, due: 0, next: null, earnIn: null };
  if (!learned || !unique.length) return none;
  const day = learnerDays(tz);
  const today = day(now);
  const held = unique.map((k) => {
    const m = moves.get(k);
    if (!m) return null;
    const { gap, last } = moveGap(m, day);
    return { level: levelFor(gap), last, due: day(m.due) };
  });
  const level = Math.min(...held.map((h) => h?.level ?? 0)) as CrownLevel;
  const goal = Math.min(level + 1, GOLD) as CrownLevel;
  const cards = held.filter((h) => h !== null);

  // The day each move below the goal reaches it if found when Recall next asks it; null if it can't then.
  const checks = held
    .filter((h) => !h || h.level < goal)
    .map((h) => (h && Math.max(h.due, today) - h.last >= LEVELS[goal - 1].days ? Math.max(h.due, today) : null));
  const earnIn = level < GOLD && checks.every((d) => d !== null) ? Math.max(today, ...(checks as number[])) - today : null;

  return {
    learned,
    level,
    moves: unique.length,
    ready: held.filter((h) => h && h.level >= goal).length,
    due: cards.filter((h) => h.due <= today).length,
    next: cards.length ? Math.max(0, Math.min(...cards.map((h) => h.due)) - today) : null,
    earnIn,
  };
}

const moveCount = (n: number) => `${n} move${n === 1 ? '' : 's'}`;

export function crownName(level: CrownLevel) {
  return level ? LEVELS[level - 1].name : 'No crown yet';
}

/** What the chapter panel and its sheet say about a crown, in this order: goal, then when, then how far. */
export interface CrownView {
  level: CrownLevel;
  /** "Silver crown", or "No crown yet": the crown's accessible name and the panel's heading. */
  label: string;
  /** The one thing that earns the next level (at gold, what gold means). */
  goal: string;
  /** Moves Recall asks now ("8 moves due."), or the day it asks next. */
  when: string | null;
  /** Moves Recall asks now, for the link beside `when`. */
  due: number;
  /** How many moves already hold the next level. */
  progress: string | null;
}

export function crownView(c: Crown, tz: string, now: Date): CrownView {
  const day = (offset: number) => dayName(offset, tz, now).phrase;
  const base = { level: c.level, label: c.level ? `${LEVELS[c.level - 1].name} crown` : 'No crown yet', due: c.due };
  if (!c.learned) return { ...base, goal: 'Learn the chapter to start its crown.', when: null, progress: null };

  const next = LEVELS[Math.min(c.level, GOLD - 1)];
  const name = next.name.toLowerCase();
  // The promise names Recall: practising a move sooner restarts its gap (crowns.test.ts).
  const goal =
    c.level === GOLD
      ? `Every move found again ${LEVELS[GOLD - 1].gap}.`
      : c.earnIn === null
        ? `${next.name} needs every move found again ${next.gap}.`
        : c.earnIn === 0
          ? `Find the due moves in Recall today to earn ${name}.`
          : c.earnIn === c.next
            ? `Find this chapter's moves in Recall ${day(c.earnIn)} to earn ${name}.`
            : `${next.name} ${day(c.earnIn)}, if you find each move when Recall asks for it.`;
  const when = c.due ? `${moveCount(c.due)} due.` : c.next !== null ? `Next check ${day(c.next)}.` : null;
  const progress = c.level === GOLD ? null : `${next.name} so far: ${c.ready} of ${moveCount(c.moves)}.`;
  return { ...base, goal, when, progress };
}

interface CrownSummary {
  chapters: number;
  learned: number;
  /** Chapters at each level, index 0 for no crown. */
  byLevel: [number, number, number, number];
}

export function crownSummary(crowns: Crown[]): CrownSummary {
  const byLevel: CrownSummary['byLevel'] = [0, 0, 0, 0];
  for (const c of crowns) byLevel[c.level]++;
  return {
    chapters: crowns.length,
    learned: crowns.filter((c) => c.learned).length,
    byLevel,
  };
}

/** The course band's one line about memory; null until a chapter is learned. */
export function memoryLine(s: CrownSummary) {
  if (!s.learned) return null;
  const [, bronze, silver, gold] = s.byLevel;
  const crowned = bronze + silver + gold;
  if (!crowned) return `Memory: no chapter crowned yet`;
  const head = `Memory: ${crowned} of ${s.chapters} chapter${s.chapters === 1 ? '' : 's'} crowned`;
  if (gold) return `${head}, ${gold} at gold`;
  if (silver) return `${head}, ${silver} at silver or better`;
  return head;
}
