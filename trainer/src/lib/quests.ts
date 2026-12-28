import { anotherRound, movesWord, recallMinutes, roundNow, stepWhere, type Round } from './today.ts';
import { chapterHref } from './units.ts';

/* Daily quests: three a day, chosen from the learner, the date and the shape of the day's plan, and
   recorded with the plan (daily.ts), so they can't change during the day. Two are done by doing
   today's plan, one for each half of it (the Recall round and the lesson), and the third is a
   stretch beyond it. Progress is read from today's plan and saved sessions (fun.ts). Pure, so
   tests/fun.test.ts can pin the choice down. */

/** What the learner has done today, from the learner's own calendar day. */
export interface Today {
  /** Lessons and checkpoints the course path finished today, as the plan ticks them. */
  lessons: number;
  /** Today's Recall rounds the plan has ticked. */
  recallRounds: number;
  /** 1 once today's plan is clear. */
  planDone: number;
  cleanDrills: number;
  /** Quizzes answered without a mistake, and checkpoints passed. */
  quizWins: number;
  courses: number;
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
}

const RECALL: QuestDef = { id: 'recall', title: 'Finish your Recall round', metric: 'recallRounds', goal: 1, href: '/recall' };
const LESSON: QuestDef = { id: 'lesson', title: 'Finish today’s lesson', metric: 'lessons', goal: 1, href: '/play' };
const CLEAN_DRILL: QuestDef = { id: 'clean-drill', title: 'Drill a chapter without a slip', metric: 'cleanDrills', goal: 1, href: '/play' };
/** The lesson's quest on a day whose plan has no lesson: a backlog holds new ones back, or none is left to learn. */
const PLAN: QuestDef = { id: 'plan', title: 'Finish today’s plan', metric: 'planDone', goal: 1, href: '/' };
/** The third quest, beyond the plan. A quiz joins them: the plan asks one only on a checkpoint day. */
const STRETCH: QuestDef[] = [
  { id: 'perfect-quiz', title: 'Ace a quiz or pass a checkpoint', metric: 'quizWins', goal: 1, href: '/play' },
  { id: 'two-courses', title: 'Practise two different courses', metric: 'courses', goal: 2, href: '/play' },
  { id: 'rush-15', title: 'Score 15 in Opening Rush', metric: 'rushBest', goal: 15, href: '/play/rush' },
  { id: 'rush-combo', title: 'Hit a combo of 8 in Opening Rush', metric: 'rushCombo', goal: 8, href: '/play/rush' },
  { id: 'rush-runs', title: 'Play 3 Opening Rush runs', metric: 'rushRuns', goal: 3, href: '/play/rush' },
];

export const QUEST_DEFS = [RECALL, LESSON, CLEAN_DRILL, PLAN, ...STRETCH];

/** What decides the day's quests, as the day's plan was recorded: it has a Recall round, a lesson or checkpoint. */
export interface DayShape {
  hasRound: boolean;
  hasLesson: boolean;
}

/**
 * One quest for the plan's Recall round, one for its lesson, then a stretch. A plan with no round
 * (nothing due this morning) is a lesson alone, so the lesson fills both plan slots; a plan with no
 * lesson has "Finish today's plan" instead; a day with nothing planned has stretches alone.
 */
function slotsFor({ hasRound, hasLesson }: DayShape): QuestDef[][] {
  if (hasRound) return [[RECALL], hasLesson ? [LESSON, CLEAN_DRILL] : [PLAN], STRETCH];
  return hasLesson ? [[LESSON], [CLEAN_DRILL], STRETCH] : [STRETCH, STRETCH, STRETCH];
}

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

/** Today's three quests for this learner. */
export function questsFor(userId: string, day: string, shape: DayShape): QuestDef[] {
  const picked: QuestDef[] = [];
  for (const [s, slot] of slotsFor(shape).entries()) {
    const pool = slot.filter((q) => !picked.includes(q));
    const pick = (d: string) => hash(`${userId}:${d}:${s}`) % pool.length;
    let i = pick(day);
    // Yesterday's pick in this slot steps aside, so the same quest doesn't come up two days running.
    if (pool.length > 1 && i === pick(dayBefore(day))) i = (i + 1) % pool.length;
    picked.push(pool[i]);
  }
  return picked;
}

/**
 * The day's quests once a change of plan gives the day another shape (a pause, a resume, a reset, a
 * new round size), moved as little as possible. The shape's own picks that the day already has go
 * back in their own slots, so a change and its undoing bring the day back where it was. Each other
 * slot keeps a recorded quest that fits it (one cleared today first, then the one already in that
 * slot), else takes the shape's own pick. A recorded quest already cleared today that fits nowhere
 * comes back in place of a new pick, so nothing cleared is lost; everything else fits the new shape,
 * so nothing is left the day can't clear.
 */
export function questsAfter(userId: string, day: string, shape: DayShape, recorded: string[], cleared: ReadonlySet<string>): string[] {
  const picks = questsFor(userId, day, shape).map((q) => q.id);
  const out = picks.map((id) => (recorded.includes(id) ? id : undefined));
  for (const [s, pool] of slotsFor(shape).entries()) {
    if (out[s]) continue;
    const fits = (id: string | undefined): id is string => !!id && pool.some((q) => q.id === id) && !out.includes(id);
    const kept = recorded.find((id) => fits(id) && cleared.has(id)) ?? (fits(recorded[s]) ? recorded[s] : recorded.find(fits));
    out[s] = kept ?? [picks[s], ...picks].find(fits) ?? pool.find((q) => fits(q.id))!.id;
  }
  const quests = out as string[];
  for (const id of recorded.filter((q) => cleared.has(q) && !quests.includes(q))) {
    const at = quests.findLastIndex((q) => !recorded.includes(q));
    quests[at >= 0 ? at : quests.findLastIndex((q) => !cleared.has(q))] = id;
  }
  return quests;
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

/**
 * Days all three quests were cleared, from every clear stored. Today counts only today's quests:
 * a clear of one recorded before the day's quests were (the day the record first ships) doesn't make three.
 */
export function clearedDays(clears: { day: string; quest: string }[], today: string, quests: Pick<QuestDef, 'id'>[]) {
  const perDay = new Map<string, number>();
  for (const c of clears) if (c.day !== today || quests.some((q) => q.id === c.quest)) perDay.set(c.day, (perDay.get(c.day) ?? 0) + 1);
  return [...perDay.values()].filter((n) => n >= 3).length;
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
  /** The plan's first item still to do. */
  first: Door | null;
  /** The plan's lesson or checkpoint while it is still to do, named the way the plan names it. */
  planned: (Door & { kind: 'lesson' | 'checkpoint' }) | null;
  /** The next lesson of the course played last (or the first course with one). */
  lesson: Door | null;
  /** Learned chapters, the most recently learned first. */
  learned: LearnedChapter[];
  /** Today's Recall round. */
  recall: Round;
  /** The next step of each course the learner hasn't practised today, the ones they've started first. */
  untouched: Door[];
}

/** A course as the quests can send the learner into it. */
export interface QuestCourse {
  courseId: string;
  isStarted: boolean;
  isRepertoire: boolean;
  isPractisedToday: boolean;
  /** Its first chapter not yet learned, in path order. */
  lesson: Door | null;
  /** Its next thing on the path, if it is something for today. */
  step: Door | null;
}

/**
 * The context's ways into the courses, from every course in catalog order: the next lesson of the
 * course picked up (`resume`) or else of the first repertoire course with one, each course's next
 * thing not practised today (the started ones first), and the learned chapters. A course paused out
 * of daily practice is offered nowhere.
 */
export function courseDoors(
  courses: QuestCourse[],
  learned: LearnedChapter[],
  { resume, paused }: { resume: string | null; paused: ReadonlySet<string> },
): Pick<QuestContext, 'lesson' | 'learned' | 'untouched'> {
  const daily = courses.filter((c) => !paused.has(c.courseId));
  const repertoire = daily.filter((c) => c.isRepertoire);
  const picked = daily.find((c) => c.courseId === resume);
  return {
    lesson: [...(picked ? [picked] : []), ...repertoire].find((c) => c.lesson)?.lesson ?? null,
    learned: learned.filter((c) => !paused.has(c.courseId)),
    untouched: [...daily.filter((c) => c.isStarted), ...repertoire.filter((c) => !c.isStarted)].filter((c) => !c.isPractisedToday).flatMap((c) => c.step ?? []),
  };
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
  const planned = (kind: 'lesson' | 'checkpoint') => (ctx.planned?.kind === kind ? opens(ctx.planned) : null);
  switch (q.metric) {
    case 'lessons':
      return opens(ctx.planned) ?? opens(ctx.lesson) ?? opens(ctx.untouched[0]) ?? fallback;
    case 'planDone':
      return opens(ctx.first) ?? { href: q.href, where: 'Opens your day' };
    case 'cleanDrills':
      return planned('lesson') ?? chapterStep(ctx.learned.find((c) => !c.isDrilledClean) ?? ctx.learned[0], 'drill') ?? opens(ctx.lesson) ?? fallback;
    case 'quizWins':
      return planned('checkpoint') ?? chapterStep(ctx.learned.find((c) => !c.isAced) ?? ctx.learned[0], 'quiz') ?? opens(ctx.lesson) ?? fallback;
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
