import { STEP_INFO, courseProgress, sidelineHref, sidelineLine, stepColumn, type Chapter, type LineProgress, type StepKind } from './course.ts';
import { dayIn } from './dueDays.ts';
import type { Opening, Stage, Tier } from './types.ts';

/* A course's path: its chapters in units, one per authored stage (`progression.stages`), taken
   breadth first. A chapter belongs to the stage of its tier; a tier the course has no stage for
   joins the nearest earlier stage, so a trap course with only a Foundation stage is one unit.
   Stages no chapter belongs to are not lessons: they close the path as ways to keep going.
   Each unit is a lesson (Learn, then Drill) per chapter and one checkpoint: every chapter's line
   from memory (Test) and its quiz, taken in parts of two chapters so each sitting is about a
   lesson long. Pure, so tests/units.test.ts runs it over every shipped course. */

const TIERS: Tier[] = ['Foundation', 'Structure', 'Plans', 'Mastery'];

export interface Unit {
  /** The stage's tier, lowercased: the checkpoint's address. */
  key: string;
  number: number;
  stage: Stage;
  chapters: Chapter[];
  /** Its checkpoint's parts, in path order. */
  parts: CheckpointPart[];
}

/** A sitting of a unit's checkpoint: some of its chapters, each one's line from memory and quiz. */
export interface CheckpointPart {
  /** Its unit, which lists it among its parts: the two point at each other, so neither is ever sent to the browser whole. */
  unit: Unit;
  /** From 1, in path order. */
  number: number;
  /** How many parts the unit's checkpoint has. */
  of: number;
  chapters: Chapter[];
  /** Its address under the course's checkpoints and its key in the day's plan, one string for both (`partKey`). */
  key: string;
}

export interface CoursePath {
  units: Unit[];
  /** The stages no chapter belongs to, in order. */
  after: Stage[];
}

export function coursePath(stages: Stage[], chs: Chapter[]): CoursePath {
  const rank = (tier: Tier | undefined) => (tier ? TIERS.indexOf(tier) : -1);
  const ordered = [...stages].sort((a, b) => rank(a.tier) - rank(b.tier));
  const members = new Map<Stage, Chapter[]>(ordered.map((s) => [s, []]));
  for (const ch of chs) {
    const home = ordered.findLast((s) => rank(s.tier) <= rank(ch.tier)) ?? ordered[0];
    if (home) members.get(home)!.push(ch);
  }
  const units: Unit[] = [];
  const after: Stage[] = [];
  for (const stage of ordered) {
    const own = members.get(stage)!;
    if (!own.length) {
      after.push(stage);
      continue;
    }
    const unit: Unit = { key: stage.tier.toLowerCase(), number: units.length + 1, stage, chapters: own, parts: [] };
    unit.parts = checkpointParts(unit);
    units.push(unit);
  }
  return { units, after };
}

/** Chapters in a checkpoint part. A unit with an odd count gives its last part one more: never a part of one chapter alone. */
const PART_CHAPTERS = 2;

/**
 * A part's key in a unit in parts: its address under the unit's (`/checkpoint/foundation/2`) and its
 * key in the day's plan, so the route and the stored plans read the one format this writes. A unit
 * in one sitting keeps its own key.
 */
export const partKey = (unitKey: string, number: number | string) => `${unitKey}/${number}`;

/** A unit's checkpoint in parts of two chapters, in path order; with an odd count the last part takes three. */
export function checkpointParts(unit: Unit): CheckpointPart[] {
  const of = Math.max(1, Math.floor(unit.chapters.length / PART_CHAPTERS));
  return Array.from({ length: of }, (_, i) => ({
    unit,
    number: i + 1,
    of,
    chapters: unit.chapters.slice(i * PART_CHAPTERS, i === of - 1 ? undefined : (i + 1) * PART_CHAPTERS),
    key: of > 1 ? partKey(unit.key, i + 1) : unit.key,
  }));
}

export const unitByKey = (path: CoursePath, key: string) => path.units.find((u) => u.key === key) ?? null;

/** A part by its key: a unit's key names its checkpoint's only part. */
export const partByKey = (path: CoursePath, key: string) => path.units.flatMap((u) => u.parts).find((p) => p.key === key) ?? null;

export const unitName = (unit: Unit) => unit.stage.tier;

/* A unit whose checkpoint is one sitting says nothing of parts: every name below asks `isInParts`. */

/** Whether a unit's checkpoint comes in more than one sitting. */
export const isInParts = (unit: Pick<Unit, 'parts'>) => unit.parts.length > 1;

/** "Foundation checkpoint": the unit's whole checkpoint. */
export const unitCheckpointName = (unit: Unit) => `${unitName(unit)} checkpoint`;

/** "2 of 3", kept on one line. */
const partOf = (part: CheckpointPart) => `${part.number}\u00a0of\u00a0${part.of}`;

/** "Part 2 of 3", or null when the checkpoint is one sitting. */
export const partLabel = (part: CheckpointPart) => (isInParts(part.unit) ? `Part\u00a0${partOf(part)}` : null);

/** "Foundation checkpoint", and "Foundation checkpoint · part 2 of 3" when it comes in parts. */
export const checkpointName = (part: CheckpointPart) => `${unitCheckpointName(part.unit)}${isInParts(part.unit) ? ` · part\u00a0${partOf(part)}` : ''}`;

/** "part 2 of the Foundation checkpoint", as a sentence names a part; "the Foundation checkpoint" in one sitting. */
export const partPhrase = (part: CheckpointPart) => `${isInParts(part.unit) ? `part\u00a0${part.number} of ` : ''}the ${unitCheckpointName(part.unit)}`;

/** "Chapter 4", "Chapters 1 and 2", "Chapters 5, 6 and 7": the chapters a part asks, by their numbers on the path. */
export function partChapters(part: Pick<CheckpointPart, 'chapters'>) {
  const n = part.chapters.map((ch) => ch.number);
  return n.length === 1 ? `Chapter ${n[0]}` : `Chapters ${n.slice(0, -1).join(', ')} and ${n.at(-1)}`;
}

/** A part's page, or a unit's: that one opens the unit's first part not yet passed. */
export const checkpointHref = (courseId: string, at: Pick<CheckpointPart, 'key'>) => `/openings/${courseId}/checkpoint/${at.key}`;

/** A chapter step's page. Sent from a checkpoint part (`from`), the step hands back to it when done. */
export function chapterHref(courseId: string, slug: string, step: StepKind, from?: Pick<CheckpointPart, 'key'>) {
  return `/openings/${courseId}/${slug}/${step}${from ? `?checkpoint=${from.key}` : ''}`;
}

/** The checkpoint a step page was sent from, by the `?checkpoint=` chapterHref wrote: a part, or a unit from a link made before parts. */
export const checkpointFrom = (path: CoursePath, param: unknown): Pick<CheckpointPart, 'key'> | null =>
  typeof param === 'string' ? (partByKey(path, param) ?? unitByKey(path, param)) : null;

/** Quiz positions a checkpoint asks of each chapter: five keeps the quiz's 80% pass mark at one slip. */
export const CHECKPOINT_QUIZ = 5;

/** What a checkpoint part (or a whole unit's) still asks: the chapters whose line from memory hasn't passed, and those whose quiz hasn't. */
export function checkpointAsks(at: Pick<CheckpointPart, 'chapters'>, byLine: Map<string, LineProgress>) {
  return {
    lines: at.chapters.filter((ch) => !byLine.get(ch.slug)?.recalled_at),
    quizzes: at.chapters.filter((ch) => !byLine.get(ch.slug)?.quizzed_at),
  };
}

/* ---------- where the learner is on it ---------- */

/** The learner's calendar, for "best tomorrow": a checkpoint part waits a night after the unit's last lesson, or an earlier part. */
export interface LessonDays {
  /** Today in the learner's timezone, YYYY-MM-DD. */
  today: string;
  dayOf: (at: Date | string) => string;
  isToday: (at: Date | string | null) => at is Date | string;
}

export function lessonDays(tz: string, now = new Date()): LessonDays {
  const today = dayIn(tz, now);
  const dayOf = (at: Date | string) => dayIn(tz, new Date(at));
  return { today, dayOf, isToday: (at): at is Date | string => !!at && dayOf(at) === today };
}

/** A chapter's lesson is done when its Learn and its Drill are. */
export const lessonDone = (p: LineProgress | undefined) => !!p?.learned_at && !!p?.drilled_at;

/** A chapter has passed its checkpoint when its line from memory and its quiz have. */
export const checkpointDone = (p: LineProgress | undefined) => !!p?.recalled_at && !!p?.quizzed_at;

/** `waiting` for lessons, `tomorrow` when the last of them (or an earlier part) was today, `open`, or `passed`. */
export type CheckpointState = 'waiting' | 'tomorrow' | 'open' | 'passed';

/** A part also waits `after` an earlier part not yet passed. */
export type PartState = CheckpointState | 'after';

/** A chapter's two checkpoint tasks, its Test (the line from memory) and its Quiz, and whether each has passed. */
export interface ChapterTasks {
  chapter: Chapter;
  isTestPassed: boolean;
  isQuizPassed: boolean;
}

/** Tasks passed, of all a checkpoint (or a part of it) asks: two a chapter. */
export interface TaskCount {
  passed: number;
  total: number;
}

const countTasks = (tasks: ChapterTasks[]): TaskCount => ({
  passed: tasks.reduce((n, t) => n + Number(t.isTestPassed) + Number(t.isQuizPassed), 0),
  total: tasks.length * 2,
});

/** Something has passed, but not everything. */
const isPartly = ({ passed, total }: TaskCount) => passed > 0 && passed < total;

const partTasks = (part: CheckpointPart, byLine: Map<string, LineProgress>): ChapterTasks[] =>
  part.chapters.map((chapter) => ({ chapter, isTestPassed: !!byLine.get(chapter.slug)?.recalled_at, isQuizPassed: !!byLine.get(chapter.slug)?.quizzed_at }));

export interface PartProgress {
  part: CheckpointPart;
  state: PartState;
  /** Each of its chapters' tasks, in path order. */
  tasks: ChapterTasks[];
  count: TaskCount;
  /** Some of the part has passed, but not all of it. */
  isPartlyPassed: boolean;
  /** Chapters whose lesson isn't done: what passing the part would test out of. */
  lessonsLeft: number;
}

export interface UnitProgress {
  unit: Unit;
  learned: number;
  /** Chapters whose line and quiz have both passed. */
  passed: number;
  /** Passed once every part is; else the state of its current part. */
  checkpoint: CheckpointState;
  /** Some of the checkpoint has passed, but not all of it. */
  isPartlyPassed: boolean;
  /** Tasks passed of the whole checkpoint's. */
  count: TaskCount;
  parts: PartProgress[];
  /** The part to take: the first not passed, null once every part is. */
  current: PartProgress | null;
}

interface NextBase {
  /** The chapter, and its first step not done: for a checkpoint, its part's first chapter still to pass. */
  slug: string;
  step: StepKind;
  name: string;
  href: string;
  /** The words on the button that goes there. */
  label: string;
}

export type PathNext =
  | (NextBase & { kind: 'lesson' })
  /** `isTomorrow`: the part is open but best left for tomorrow, after the unit's last lesson or an earlier part today. */
  | (NextBase & { kind: 'checkpoint'; part: CheckpointPart; isTomorrow: boolean });

/** The path's next thing if it is something for today: a checkpoint best left for tomorrow isn't. */
export const forToday = (next: PathNext | null) => (next && !(next.kind === 'checkpoint' && next.isTomorrow) ? next : null);

/** How the day's plan names the path's next thing: its chapter's slug, or its checkpoint part's key. */
export const nextKey = (next: PathNext) => (next.kind === 'checkpoint' ? next.part.key : next.slug);


export const isPartPassed = (part: CheckpointPart, byLine: Map<string, LineProgress>) => part.chapters.every((ch) => checkpointDone(byLine.get(ch.slug)));

/** The first of a unit's parts not yet passed, if any. */
export const firstUnpassed = (unit: Unit, byLine: Map<string, LineProgress>) => unit.parts.find((p) => !isPartPassed(p, byLine));

/** The part a unit's own address opens: its first not yet passed, else its first. */
export const partToOpen = (unit: Unit, byLine: Map<string, LineProgress>) => firstUnpassed(unit, byLine) ?? unit.parts[0];

/** When a part's last line or quiz passed. The part must be passed: every chapter in it has both stamps. */
const passedAt = (part: CheckpointPart, byLine: Map<string, LineProgress>) =>
  new Date(Math.max(...part.chapters.flatMap((ch) => [byLine.get(ch.slug)!.recalled_at, byLine.get(ch.slug)!.quizzed_at]).map((t) => new Date(t!).getTime())));

/** A part waits a night after the unit's last lesson, and after any earlier part passed today: one part a day. */
function restsToday(current: CheckpointPart, byLine: Map<string, LineProgress>, days: LessonDays) {
  const isToday = (day: string) => day === days.today;
  const earlier = current.unit.parts.slice(0, current.number - 1);
  return isToday(lastLessonDay(current.unit.chapters.map((ch) => byLine.get(ch.slug)), days)) || earlier.some((p) => isToday(days.dayOf(passedAt(p, byLine))));
}

function checkpointState(unit: Unit, current: CheckpointPart | undefined, byLine: Map<string, LineProgress>, days?: LessonDays): CheckpointState {
  if (!current) return 'passed';
  if (!unit.chapters.every((ch) => lessonDone(byLine.get(ch.slug)))) return 'waiting';
  if (days && restsToday(current, byLine, days)) return 'tomorrow';
  return 'open';
}

/**
 * Each part of a unit's checkpoint and where it stands. The parts open once every lesson in the
 * unit is done, one after another: the first not passed is the one to take, and it is best left
 * for tomorrow when the unit's last lesson, or an earlier part, was today.
 */
function unitProgress(unit: Unit, byLine: Map<string, LineProgress>, days?: LessonDays): UnitProgress {
  const rows = unit.chapters.map((ch) => byLine.get(ch.slug));
  const current = firstUnpassed(unit, byLine);
  const checkpoint = checkpointState(unit, current, byLine, days);
  const stateOf = (part: CheckpointPart): PartState => {
    if (isPartPassed(part, byLine)) return 'passed';
    if (part === current || checkpoint === 'waiting') return checkpoint;
    return 'after';
  };
  const parts = unit.parts.map((part): PartProgress => {
    const own = part.chapters.map((ch) => byLine.get(ch.slug));
    const tasks = partTasks(part, byLine);
    const count = countTasks(tasks);
    return {
      part,
      state: stateOf(part),
      tasks,
      count,
      isPartlyPassed: isPartly(count),
      lessonsLeft: own.filter((p) => !lessonDone(p)).length,
    };
  });
  const count = countTasks(parts.flatMap((s) => s.tasks));
  return {
    unit,
    learned: rows.filter(lessonDone).length,
    passed: rows.filter(checkpointDone).length,
    checkpoint,
    isPartlyPassed: isPartly(count),
    count,
    parts,
    current: parts.find((s) => s.part === current) ?? null,
  };
}

/** A lesson stamped no earlier than the chapter's passed Test was a test-out, not a lesson taken. */
const isLessonStamp = (p: LineProgress, at: string | Date | null): at is string | Date =>
  !!at && (!p.recalled_at || new Date(at).getTime() < new Date(p.recalled_at).getTime());

/** The day of the latest lesson among the chapters the checkpoint still has to ask. */
function lastLessonDay(rows: (LineProgress | undefined)[], days: LessonDays) {
  let last = '';
  for (const p of rows) {
    if (!p || checkpointDone(p)) continue;
    for (const at of [p.learned_at, p.drilled_at]) {
      if (!isLessonStamp(p, at)) continue;
      const day = days.dayOf(at);
      if (day > last) last = day;
    }
  }
  return last;
}

/* ---------- how the path shows a checkpoint ---------- */

/** The button that takes a part best left for tomorrow today, on the path and on Home alike. */
const anyway = (isPartlyPassed: boolean) => (isPartlyPassed ? 'Finish it now anyway' : 'Take it now anyway');

/** "3 of 4 passed": a checkpoint's or a part's tasks, said once any has passed; "3 of 4" kept on one line. */
export const taskCountWords = (count: TaskCount) => `${count.passed}\u00a0of\u00a0${count.total} passed`;

/**
 * Where a part stands, said beside it: passed, or when it can be taken. How much of it has passed is
 * said with its chapters (`taskCountWords`), so a started part still says what it waits for.
 * `isNext`: it is the path's next thing.
 */
export function partStatus(s: PartProgress, isNext: boolean) {
  const { part } = s;
  if (s.state === 'passed') return 'Passed';
  if (s.state === 'tomorrow') return 'Best tomorrow';
  if (s.state === 'open') return isNext && isInParts(part.unit) ? 'Up next' : 'Ready';
  if (s.state === 'after') return `After part ${part.number - 1}`;
  return `After chapter ${part.unit.chapters.at(-1)!.number}`;
}

/**
 * What the path says of a unit's whole checkpoint. `status`, beside its name: how many of its tasks
 * have passed once any has, else when it opens or how it comes (in one sitting, what it says of that
 * sitting). `when`, with its description: in one sitting whose count took the heading, when it can be
 * taken, so that is still said. A unit in parts says that on each part.
 */
export function unitCheckpointStatus(w: UnitProgress): { status: string; when: string | null } {
  const sole = isInParts(w.unit) ? null : w.parts[0];
  if (w.checkpoint === 'passed') return { status: 'Passed', when: null };
  if (w.isPartlyPassed) return { status: taskCountWords(w.count), when: sole && w.checkpoint !== 'open' ? partStatus(sole, false) : null };
  if (sole) return { status: partStatus(sole, false), when: null };
  if (w.checkpoint === 'waiting') return { status: `After chapter ${w.unit.chapters.at(-1)!.number}`, when: null };
  return { status: `${w.parts.length} parts`, when: null };
}

/**
 * The one button a part's row offers, if any: taking it before tomorrow, testing out of lessons not
 * yet taken (on the first part that has some), or, in a unit in parts, the path's next thing.
 */
export function partAction(w: UnitProgress, s: PartProgress, next: PathNext | null) {
  if (s.state === 'tomorrow') return anyway(s.isPartlyPassed);
  if (s.state === 'waiting' && s === w.parts.find((p) => p.state === 'waiting' && p.lessonsLeft)) return s.isPartlyPassed ? 'Finish the test-out' : 'Already know these? Test out';
  if (next?.kind === 'checkpoint' && next.part === s.part && isInParts(w.unit)) return next.label;
  return null;
}

/**
 * How a part's end screen names the unit's part to take next, once this one has passed: when, and
 * the button that takes it now. Null when no part is left.
 */
export function nextPartWords(s: PartProgress | null) {
  if (!s) return null;
  const name = `Part ${s.part.number}`;
  const go = { label: `Continue to part ${s.part.number} now` };
  if (s.state === 'tomorrow') return { note: `${name} is on tomorrow’s plan.`, ...go };
  if (s.state === 'waiting') {
    const note = `${name} opens after chapter ${s.part.unit.chapters.at(-1)!.number}.`;
    return s.lessonsLeft ? { note, label: `Test out part ${s.part.number} now` } : { note, label: null };
  }
  return { note: `${name} is next.`, ...go };
}

/* ---------- what the learner finished ---------- */

/** A lesson or a checkpoint part finished today: `key` is the chapter's slug or the part's key, `at` when, `chapter` the lesson's number on the path. */
export type PathFinish = { kind: 'lesson'; key: string; name: string; chapter: number; at: Date } | { kind: 'checkpoint'; key: string; name: string; at: Date };

/** A passed part as finished. The one that passed its unit's whole checkpoint, the last to pass, is named for that. */
function partFinish(part: CheckpointPart, byLine: Map<string, LineProgress>): PathFinish {
  const { parts } = part.unit;
  const isUnitPassed = parts.every((p) => isPartPassed(p, byLine));
  const last = isUnitPassed ? parts.reduce((a, b) => (passedAt(b, byLine) >= passedAt(a, byLine) ? b : a)) : null;
  return { kind: 'checkpoint', key: part.key, name: part === last ? unitCheckpointName(part.unit) : checkpointName(part), at: passedAt(part, byLine) };
}

/** A part passed today: every line and quiz in it passed, the last of them today. */
const partPassedToday = (part: CheckpointPart, byLine: Map<string, LineProgress>, days: LessonDays) =>
  isPartPassed(part, byLine) && days.isToday(passedAt(part, byLine));

/**
 * What the course finished today, the day's one lesson and any more: a chapter's lesson finished
 * today (its Drill passed) or a checkpoint part passed today. A sideline's Drill, one checkpoint
 * item, a lone Quiz or the lessons a test-out counts are not one.
 */
export function finishedToday(path: CoursePath, byLine: Map<string, LineProgress>, days: LessonDays): PathFinish[] {
  const { isToday } = days;
  return path.units.flatMap((u): PathFinish[] => {
    const lessons = u.chapters.flatMap((ch): PathFinish[] => {
      const p = byLine.get(ch.slug);
      return p && isLessonStamp(p, p.drilled_at) && isToday(p.drilled_at)
        ? [{ kind: 'lesson', key: ch.slug, name: ch.name, chapter: ch.number, at: new Date(p.drilled_at) }]
        : [];
    });
    return [...lessons, ...u.parts.filter((part) => partPassedToday(part, byLine, days)).map((part) => partFinish(part, byLine))];
  });
}

/* ---------- the next thing ---------- */

/** A lesson as the path's next thing: its Learn, or its Drill once learned. */
function lessonNext(courseId: string, ch: Pick<Chapter, 'slug' | 'name'>, byLine: Map<string, LineProgress>): PathNext {
  const isLearned = !!byLine.get(ch.slug)?.learned_at;
  const step = isLearned ? 'drill' : 'learn';
  return { kind: 'lesson', slug: ch.slug, step, name: ch.name, href: chapterHref(courseId, ch.slug, step), label: isLearned ? 'Continue the lesson' : 'Start the lesson' };
}

/** A checkpoint part as the path's next thing, from its first chapter still to pass. */
function checkpointNext(courseId: string, part: CheckpointPart, byLine: Map<string, LineProgress>, isTomorrow = false): PathNext {
  const ch = part.chapters.find((c) => !checkpointDone(byLine.get(c.slug))) ?? part.chapters[0];
  const isStarted = isPartly(countTasks(partTasks(part, byLine)));
  const verb = isStarted ? 'Finish' : 'Take';
  const label = partLabel(part);
  return {
    kind: 'checkpoint',
    part,
    isTomorrow,
    slug: ch.slug,
    step: byLine.get(ch.slug)?.recalled_at ? 'quiz' : 'recall',
    name: checkpointName(part),
    href: checkpointHref(courseId, part),
    label: isTomorrow ? anyway(isStarted) : label ? `${verb} ${label.toLowerCase()}` : `${verb} the checkpoint`,
  };
}

/**
 * Where the day's recorded lesson or checkpoint part stands now: still to do, as the step it is at,
 * or done, as its finish. Null if the course no longer has it. A record made before checkpoints had
 * parts names a whole unit: it stands for the part of it passed today, else the part to take.
 */
export function pathItem(
  courseId: string,
  path: CoursePath,
  byLine: Map<string, LineProgress>,
  item: { kind: 'lesson' | 'checkpoint'; key: string },
  days: LessonDays,
): { next: PathNext } | { finish: PathFinish } | null {
  if (item.kind === 'lesson') {
    const ch = path.units.flatMap((u) => u.chapters).find((c) => c.slug === item.key);
    if (!ch) return null;
    const p = byLine.get(ch.slug);
    if (lessonDone(p)) return { finish: { kind: 'lesson', key: ch.slug, name: ch.name, chapter: ch.number, at: new Date(p!.drilled_at!) } };
    return { next: lessonNext(courseId, ch, byLine) };
  }
  const named = partByKey(path, item.key);
  const unit = named ? null : unitByKey(path, item.key);
  const part = named ?? (unit && (unit.parts.find((p) => partPassedToday(p, byLine, days)) ?? partToOpen(unit, byLine)));
  if (!part) return null;
  if (isPartPassed(part, byLine)) return { finish: partFinish(part, byLine) };
  return { next: checkpointNext(courseId, part, byLine) };
}

/** The key the day's recorded item goes by now: a unit's key from before parts becomes the part `pathItem` found for it. */
export const itemKey = (item: { next: PathNext } | { finish: PathFinish }) => ('finish' in item ? item.finish.key : nextKey(item.next));

/**
 * Every unit's state and the one next thing: the first lesson not done in path order, or an open
 * checkpoint part before the lessons after it. A part best left until tomorrow lets the path go
 * on to the next lesson, and comes back as the next thing, marked `isTomorrow`, only when nothing
 * else is left. `tomorrow` is the path's first thing once the night has passed: that waiting part
 * when it comes before today's next, else today's next.
 */
export function walkPath(courseId: string, path: CoursePath, byLine: Map<string, LineProgress>, days?: LessonDays) {
  const units = path.units.map((u) => unitProgress(u, byLine, days));
  let next: PathNext | null = null;
  let later: UnitProgress | null = null;
  for (const s of units) {
    const lesson = s.unit.chapters.find((ch) => !lessonDone(byLine.get(ch.slug)));
    if (lesson) {
      next = lessonNext(courseId, lesson, byLine);
      break;
    }
    if (s.checkpoint === 'open') {
      next = checkpointNext(courseId, s.current!.part, byLine);
      break;
    }
    if (s.checkpoint === 'tomorrow') later ??= s;
  }
  const waiting = later ? checkpointNext(courseId, later.current!.part, byLine, true) : null;
  return { units, next: next ?? waiting, tomorrow: waiting ?? next };
}

/* ---------- end screens ---------- */

/** An end screen's way on. */
export interface NextLink {
  href: string;
  label: string;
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

/** Progress as it will read once `steps` of these chapters are saved, at `at`: what an end screen points past. */
export function assumeSaved(byLine: Map<string, LineProgress>, slugs: string[], steps: StepKind[], at: string) {
  const out = new Map(byLine);
  for (const slug of slugs) {
    const row = { ...(out.get(slug) ?? noProgress(slug)) };
    for (const step of steps) row[stepColumn(step)] ??= at;
    out.set(slug, row);
  }
  return out;
}

/** How an end screen names a chapter to go on to: its number and name, or the name alone when that is long. */
export function chapterLabel(ch: Pick<Chapter, 'number' | 'name'>) {
  const full = `Next: chapter ${ch.number}, ${ch.name}`;
  return full.length <= 56 ? full : `Next: ${ch.name}`;
}

/** The path's next thing as an end screen's button, or null when it has nothing more for today. `from` is the chapter the session was. */
export function pathNext(op: Opening, chs: Chapter[], byLine: Map<string, LineProgress>, days?: LessonDays, from?: string): NextLink | null {
  const next = forToday(courseProgress(op, byLine, days, chs).next);
  if (!next) return null;
  if (next.kind === 'checkpoint') return { href: next.href, label: `Next: ${next.name}` };
  if (next.slug === from) return { href: next.href, label: `Next: ${STEP_INFO[next.step].label}` };
  return { href: next.href, label: chapterLabel(chs.find((ch) => ch.slug === next.slug)!) };
}

/**
 * Where the button at the end of a passed step goes. Learn hands on to the chapter's Drill and a
 * Test to its Quiz; a Drill or a Quiz to the path's next thing, as if this step were already saved,
 * so the button agrees with the course page once it is. Null: nothing more on this course today.
 */
export function nextAfter(
  op: Opening,
  chs: Chapter[],
  slug: string,
  step: StepKind,
  byLine: Map<string, LineProgress>,
  days?: LessonDays,
  now = new Date(),
): NextLink | null {
  if (sidelineLine(op, slug)) {
    return step === 'learn'
      ? { href: chapterHref(op.id, slug, 'drill'), label: `Next: ${STEP_INFO.drill.label}` }
      : { href: sidelineHref(op.id, slug), label: 'Back to sidelines' };
  }
  if (step === 'learn') return { href: chapterHref(op.id, slug, 'drill'), label: 'Play it back from memory' };
  if (step === 'recall') return { href: chapterHref(op.id, slug, 'quiz'), label: `Next: ${STEP_INFO.quiz.label}` };
  const saved = assumeSaved(byLine, [slug], step === 'drill' ? ['learn', 'drill'] : ['quiz'], now.toISOString());
  return pathNext(op, chs, saved, days, slug);
}
