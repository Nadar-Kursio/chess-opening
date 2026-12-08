import { dayName } from './dueDays.ts';

/* A chapter's crown: memory earned over time, apart from the steps that finish the chapter. Each
   move earns a level by being found again after a real gap: bronze after a day, silver after a week,
   gold after three weeks, each gap counted from the answer before (or from the Learn that added the
   move). A miss sends the move back to the start, and the chapter wears its weakest move's level.
   Overdue moves keep their level: the crown only says when to come back. Pure, so
   tests/crowns.test.ts checks the rules. */

export type CrownLevel = 0 | 1 | 2 | 3;
export const GOLD = 3;

export const LEVELS = [
  { name: 'Bronze', days: 1, gap: 'a day' },
  { name: 'Silver', days: 7, gap: 'a week' },
  { name: 'Gold', days: 21, gap: 'three weeks' },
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
  /** Some move was due before today began. */
  overdue: boolean;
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
  const none: Crown = { learned, level: 0, moves: unique.length, ready: 0, due: 0, overdue: false, next: null, earnIn: null };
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
    overdue: cards.some((h) => h.due < today),
    next: cards.length ? Math.max(0, Math.min(...cards.map((h) => h.due)) - today) : null,
    earnIn,
  };
}

const moveCount = (n: number) => `${n} move${n === 1 ? '' : 's'}`;
const lower = (level: CrownLevel) => LEVELS[level - 1].name.toLowerCase();

export function crownName(level: CrownLevel) {
  return level ? LEVELS[level - 1].name : 'No crown yet';
}

/** The level in words, for a crown drawn without its name beside it. */
export function crownLabel(level: CrownLevel) {
  return level ? `${LEVELS[level - 1].name} crown` : 'No crown yet';
}

/** What the chapter panel says about a crown: each line is null when it has nothing to say. */
export interface CrownView {
  level: CrownLevel;
  /** "Silver crown", or "No crown yet": the crown's accessible name and the panel's heading. */
  label: string;
  /** How far the moves are toward the next level. */
  progress: string;
  /** When to come back, and what that earns. */
  next: string | null;
  /** Moves due now, with what recalling them does. */
  due: string | null;
  overdue: boolean;
}

export function crownView(c: Crown, tz: string, now: Date): CrownView {
  const when = (offset: number) => dayName(offset, tz, now).phrase;
  const base = { level: c.level, label: crownLabel(c.level), overdue: c.overdue };
  if (!c.learned) return { ...base, progress: 'Learn the chapter to start its crown.', next: null, due: null };

  const goal = Math.min(c.level + 1, GOLD) as CrownLevel;
  const progress =
    c.level === GOLD
      ? `Every move found again after ${LEVELS[GOLD - 1].gap} or more.`
      : `${LEVELS[goal - 1].name}: ${c.ready} of ${moveCount(c.moves)} found again after ${LEVELS[goal - 1].gap} or more.`;

  if (c.due) {
    const them = c.due === 1 ? 'it' : 'them';
    // Found again the day they were played, moves without a crown earn nothing yet: say what will.
    const aim =
      c.earnIn === 0
        ? `Recall ${them} to earn ${lower(goal)}.`
        : c.level
          ? `Recall ${them} to keep ${lower(c.level)}.`
          : `Recall ${them}, then find ${them} again on a later day to earn bronze.`;
    return { ...base, progress, next: null, due: `${moveCount(c.due)} due${c.overdue ? '' : ' today'}. ${aim}` };
  }
  if (c.next === null) return { ...base, progress, next: null, due: null };
  let next = `Next check ${when(c.next)}.`;
  if (c.earnIn === c.next) next += ` Find these moves then to earn ${lower(goal)}.`;
  else if (c.earnIn !== null) next += ` Find each move when it's due to earn ${lower(goal)} ${when(c.earnIn)}.`;
  return { ...base, progress, next, due: null };
}

export interface CrownSummary {
  chapters: number;
  learned: number;
  /** Chapters at each level, index 0 for no crown. */
  byLevel: [number, number, number, number];
  /** Chapters with a move due before today began. */
  overdue: number;
}

export function crownSummary(crowns: Crown[]): CrownSummary {
  const byLevel: CrownSummary['byLevel'] = [0, 0, 0, 0];
  for (const c of crowns) byLevel[c.level]++;
  return {
    chapters: crowns.length,
    learned: crowns.filter((c) => c.learned).length,
    byLevel,
    overdue: crowns.filter((c) => c.overdue).length,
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
