import { anotherRound, movesWord, recallMinutes, roundNow, stepWhere, type Round } from './today.ts';
import { chapterHref } from './units.ts';

/* Daily quests: three a day, one from each slot, chosen from the learner and the date alone, so
   every page agrees on today's quests without storing them. Progress is read from today's saved
   sessions (fun.ts). Pure, so tests/fun.test.ts can pin the choice down. */

/** What the learner has done today, from the learner's own calendar day. */
export interface Today {
  moves: number;
  sessions: number;
  courses: number;
  learned: number;
  cleanDrills: number;
  perfectQuizzes: number;
  recallRounds: number;
  rushBest: number;
  rushCombo: number;
  rushRuns: number;
}

export interface QuestDef {
  id: string;
  title: string;
  metric: keyof Today;
  goal: number;
  /** Where to go when nothing more specific fits (questDoor). */
  href: string;
  /** Only offered to a learner who already has Recall cards from before today. */
  needsDeck?: boolean;
}

const SLOTS: QuestDef[][] = [
  [
    { id: 'moves-20', title: 'Find 20 moves', metric: 'moves', goal: 20, href: '/play' },
    { id: 'moves-40', title: 'Find 40 moves', metric: 'moves', goal: 40, href: '/play' },
    { id: 'moves-60', title: 'Find 60 moves', metric: 'moves', goal: 60, href: '/play' },
  ],
  [
    { id: 'learn', title: 'Learn a new chapter', metric: 'learned', goal: 1, href: '/play' },
    { id: 'recall', title: 'Finish a Recall round', metric: 'recallRounds', goal: 1, href: '/recall', needsDeck: true },
    { id: 'clean-drill', title: 'Drill a chapter without a slip', metric: 'cleanDrills', goal: 1, href: '/play' },
    { id: 'perfect-quiz', title: 'Ace a quiz with no mistakes', metric: 'perfectQuizzes', goal: 1, href: '/play' },
    { id: 'two-courses', title: 'Practise two different courses', metric: 'courses', goal: 2, href: '/play' },
  ],
  [
    { id: 'rush-15', title: 'Score 15 in Opening Rush', metric: 'rushBest', goal: 15, href: '/play/rush' },
    { id: 'rush-combo', title: 'Hit a combo of 8 in Opening Rush', metric: 'rushCombo', goal: 8, href: '/play/rush' },
    { id: 'rush-runs', title: 'Play 3 Opening Rush runs', metric: 'rushRuns', goal: 3, href: '/play/rush' },
    { id: 'sessions-3', title: 'Finish 3 sessions', metric: 'sessions', goal: 3, href: '/play' },
  ],
];

export const QUEST_DEFS = SLOTS.flat();

/** FNV-1a: a small, stable string hash, the same on every server. */
export function hash(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function dayBefore(day: string) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Today's three quests for this learner. `hasDeck`: they had Recall cards before today began. */
export function questsFor(userId: string, day: string, { hasDeck }: { hasDeck: boolean }): QuestDef[] {
  return SLOTS.map((slot, s) => {
    const pool = slot.filter((q) => hasDeck || !q.needsDeck);
    const pick = (d: string) => hash(`${userId}:${d}:${s}`) % pool.length;
    let i = pick(day);
    // Yesterday's pick in this slot steps aside, so the same quest doesn't come up two days running.
    if (pool.length > 1 && i === pick(dayBefore(day))) i = (i + 1) % pool.length;
    return pool[i];
  });
}

export interface QuestState extends QuestDef {
  value: number;
  done: boolean;
  share: number;
}

export function questStates(quests: QuestDef[], today: Today): QuestState[] {
  return quests.map((q) => {
    const value = Math.min(q.goal, today[q.metric]);
    return { ...q, value, done: value >= q.goal, share: value / q.goal };
  });
}

export function questById(id: string) {
  return QUEST_DEFS.find((q) => q.id === id) ?? null;
}

/* ---------- where each quest goes ---------- */

/** A quest's way in: the session it opens, and how its chip names it. */
export interface Door {
  href: string;
  where: string;
}

/** A learned chapter, as the drill and quiz quests choose between them. */
export interface LearnedChapter {
  courseId: string;
  courseName: string;
  /** Its number on the path. */
  chapter: number;
  slug: string;
  /** A Drill of it has been played with no mistake and no hint. */
  isDrilledClean: boolean;
  /** Its quiz has been answered without a mistake. */
  isAced: boolean;
}

export interface QuestContext {
  /** Today's first plan item, and the where its end screen would name it by. */
  first: Door | null;
  /** The next lesson of the course played last (or the first course with one). */
  lesson: Door | null;
  /** Learned chapters, the most recently learned first. */
  learned: LearnedChapter[];
  /** Today's Recall round. */
  recall: Round;
  /** The next step of each course the learner hasn't practised today, the ones they've started first. */
  untouched: Door[];
}

/** Rush quests skip the lobby: a run over every course started. */
const RUSH_RUN = '/play/rush/run?course=all';

/**
 * Where an open quest goes: the session that moves it on, worked out from the same data as the
 * Today plan, so a quest and the plan never disagree. A done quest goes nowhere.
 */
export function questDoor(q: QuestState, ctx: QuestContext): Door | null {
  if (q.done) return null;
  const fallback = { href: q.href, where: 'Opens Play' };
  const opens = (d: Door | null | undefined) => (d ? { href: d.href, where: `Opens ${d.where}` } : null);
  const chapterStep = (c: LearnedChapter | undefined, step: 'drill' | 'quiz') =>
    c ? { href: chapterHref(c.courseId, c.slug, step), where: `Opens ${stepWhere(c.courseName, c.chapter, step)}` } : null;
  switch (q.metric) {
    case 'moves':
      return ctx.first ? { href: ctx.first.href, where: `Starts with ${ctx.first.where}` } : fallback;
    case 'sessions':
      return ctx.first ? { href: ctx.first.href, where: `${q.goal - q.value} more, starting with ${ctx.first.where}` } : fallback;
    case 'learned':
      return opens(ctx.lesson) ?? opens(ctx.untouched[0]) ?? fallback;
    case 'cleanDrills':
      return chapterStep(ctx.learned.find((c) => !c.isDrilledClean) ?? ctx.learned[0], 'drill') ?? opens(ctx.lesson) ?? fallback;
    case 'perfectQuizzes':
      return chapterStep(ctx.learned.find((c) => !c.isAced) ?? ctx.learned[0], 'quiz') ?? opens(ctx.lesson) ?? fallback;
    case 'recallRounds':
      if (roundNow(ctx.recall)) return { href: '/recall/session', where: `${movesWord(roundNow(ctx.recall))}, about ${recallMinutes(roundNow(ctx.recall))} min` };
      if (ctx.recall.another) return { href: '/recall/session', where: anotherRound(ctx.recall.another) };
      return { href: '/stats/practice', where: 'Nothing due, so your shakiest moves' };
    case 'courses':
      return opens(ctx.untouched[0]) ?? fallback;
    case 'rushBest':
      return { href: RUSH_RUN, where: q.value ? `Best today ${q.value} of ${q.goal}` : 'Straight into a run' };
    case 'rushCombo':
      return { href: RUSH_RUN, where: q.value ? `Best combo today ${q.value} of ${q.goal}` : 'Straight into a run' };
    case 'rushRuns':
      return { href: RUSH_RUN, where: q.value ? `${q.value} of ${q.goal} runs today` : 'Straight into a run' };
  }
}
