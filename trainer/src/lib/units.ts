import { STEP_INFO, courseProgress, sidelineLine, stepColumn, type Chapter, type LineProgress, type StepKind } from './course.ts';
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
  unit: Unit;
  /** From 1, in path order. */
  number: number;
  /** How many parts the unit's checkpoint has. */
  of: number;
  chapters: Chapter[];
  /** Its address under the course's checkpoints and its key in the day's plan: the unit's key, then `/2` when the unit has more than one part. */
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

/** A unit's checkpoint in parts of two chapters, in path order; with an odd count the last part takes three. */
export function checkpointParts(unit: Unit): CheckpointPart[] {
  const of = Math.max(1, Math.floor(unit.chapters.length / PART_CHAPTERS));
  return Array.from({ length: of }, (_, i) => ({
    unit,
    number: i + 1,
    of,
    chapters: unit.chapters.slice(i * PART_CHAPTERS, i === of - 1 ? undefined : (i + 1) * PART_CHAPTERS),
    key: of > 1 ? `${unit.key}/${i + 1}` : unit.key,
  }));
}

export const unitByKey = (path: CoursePath, key: string) => path.units.find((u) => u.key === key) ?? null;

/** A part by its key: a unit's key names its checkpoint's only part. */
export const partByKey = (path: CoursePath, key: string) => path.units.flatMap((u) => u.parts).find((p) => p.key === key) ?? null;

export const unitName = (unit: Unit) => unit.stage.tier;

/** "Foundation checkpoint", and "Foundation checkpoint · part 2 of 3" when it comes in parts. */
export const checkpointName = (part: CheckpointPart) => `${unitName(part.unit)} checkpoint${part.of > 1 ? ` · part ${part.number} of ${part.of}` : ''}`;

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
export const checkpointFrom = (path: CoursePath, param: unknown) => (typeof param === 'string' ? (partByKey(path, param) ?? unitByKey(path, param)) : null);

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

/** The learner's calendar, for "best tomorrow": a checkpoint part waits a night after the unit's last lesson, or the part before it. */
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

/** `waiting` for lessons, `tomorrow` when the last of them (or the part before) was today, `open`, or `passed`. */
export type CheckpointState = 'waiting' | 'tomorrow' | 'open' | 'passed';

/** A part also waits `after` an earlier part not yet passed. */
export type PartState = CheckpointState | 'after';

export interface PartProgress {
  part: CheckpointPart;
  state: PartState;
  /** Chapters whose line and quiz have both passed. */
  passed: number;
  /** Some of the part has passed, but not all of it. */
  isStarted: boolean;
}

export interface UnitProgress {
  unit: Unit;
  learned: number;
  /** Chapters whose line and quiz have both passed. */
  passed: number;
  /** Passed once every part is; else the state of its first part not passed. */
  checkpoint: CheckpointState;
  /** Some of the checkpoint has passed, but not all of it. */
  isStarted: boolean;
  parts: PartProgress[];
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
  /** `isTomorrow`: the part is open but best left for tomorrow, after the unit's last lesson or the part before it today. */
  | (NextBase & { kind: 'checkpoint'; part: CheckpointPart; isTomorrow: boolean });

/** The path's next thing if it is something for today: a checkpoint best left for tomorrow isn't. */
export const forToday = (next: PathNext | null) => (next && !(next.kind === 'checkpoint' && next.isTomorrow) ? next : null);

/** How the day's plan names the path's next thing: its chapter's slug, or its checkpoint part's key. */
export const nextKey = (next: PathNext) => (next.kind === 'checkpoint' ? next.part.key : next.slug);

const isStartedOn = (rows: (LineProgress | undefined)[]) => !rows.every(checkpointDone) && rows.some((p) => p?.recalled_at || p?.quizzed_at);

/**
 * Each part of a unit's checkpoint and where it stands. The parts open once every lesson in the
 * unit is done, one after another: the first not passed is the one to take, and it is best left
 * for tomorrow when the unit's last lesson, or the part before it, was today.
 */
function unitProgress(unit: Unit, byLine: Map<string, LineProgress>, days?: LessonDays): UnitProgress {
  const rows = unit.chapters.map((ch) => byLine.get(ch.slug));
  const learned = rows.filter(lessonDone).length;
  const isLearned = learned === rows.length;
  const parts: PartProgress[] = [];
  for (const part of unit.parts) {
    const own = part.chapters.map((ch) => byLine.get(ch.slug));
    const passed = own.filter(checkpointDone).length;
    const before = parts.at(-1)?.part;
    const state: PartState =
      passed === own.length
        ? 'passed'
        : !isLearned
          ? 'waiting'
          : parts.some((p) => p.state !== 'passed')
            ? 'after'
            : days && [lastLessonDay(rows, days), before ? days.dayOf(passedAt(before, byLine)) : ''].includes(days.today)
              ? 'tomorrow'
              : 'open';
    parts.push({ part, state, passed, isStarted: isStartedOn(own) });
  }
  const first = parts.find((p) => p.state !== 'passed');
  return {
    unit,
    learned,
    passed: rows.filter(checkpointDone).length,
    checkpoint: first ? (first.state as CheckpointState) : 'passed',
    isStarted: isStartedOn(rows),
    parts,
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

/** When a passed part's last line or quiz passed. */
const passedAt = (part: CheckpointPart, byLine: Map<string, LineProgress>) =>
  new Date(Math.max(...part.chapters.flatMap((ch) => [byLine.get(ch.slug)!.recalled_at, byLine.get(ch.slug)!.quizzed_at]).map((t) => new Date(t!).getTime())));

/** A lesson or a checkpoint part finished today: `key` is the chapter's slug or the part's key, `at` when, `chapter` the lesson's number on the path. */
export type PathFinish = { kind: 'lesson'; key: string; name: string; chapter: number; at: Date } | { kind: 'checkpoint'; key: string; name: string; at: Date };

const partFinish = (part: CheckpointPart, byLine: Map<string, LineProgress>): PathFinish => ({
  kind: 'checkpoint',
  key: part.key,
  name: checkpointName(part),
  at: passedAt(part, byLine),
});

export const isPartPassed = (part: CheckpointPart, byLine: Map<string, LineProgress>) => part.chapters.every((ch) => checkpointDone(byLine.get(ch.slug)));

/** The part a unit's own address opens: its first not yet passed, else its first. */
export const partToOpen = (unit: Unit, byLine: Map<string, LineProgress>) => unit.parts.find((p) => !isPartPassed(p, byLine)) ?? unit.parts[0];

/** A part passed today: every line and quiz in it passed, the last of them today. */
const partPassedToday = (part: CheckpointPart, byLine: Map<string, LineProgress>, { isToday }: LessonDays) =>
  isPartPassed(part, byLine) && part.chapters.some((ch) => isToday(byLine.get(ch.slug)!.recalled_at) || isToday(byLine.get(ch.slug)!.quizzed_at));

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

/** A lesson as the path's next thing: its Learn, or its Drill once learned. */
function lessonNext(courseId: string, ch: Pick<Chapter, 'slug' | 'name'>, byLine: Map<string, LineProgress>): PathNext {
  const isLearned = !!byLine.get(ch.slug)?.learned_at;
  const step = isLearned ? 'drill' : 'learn';
  return { kind: 'lesson', slug: ch.slug, step, name: ch.name, href: chapterHref(courseId, ch.slug, step), label: isLearned ? 'Continue the lesson' : 'Start the lesson' };
}

/** A checkpoint part as the path's next thing, from its first chapter still to pass. */
function checkpointNext(courseId: string, part: CheckpointPart, byLine: Map<string, LineProgress>, isTomorrow = false): PathNext {
  const ch = part.chapters.find((c) => !checkpointDone(byLine.get(c.slug))) ?? part.chapters[0];
  const verb = isStartedOn(part.chapters.map((c) => byLine.get(c.slug))) ? 'Finish' : 'Take';
  return {
    kind: 'checkpoint',
    part,
    isTomorrow,
    slug: ch.slug,
    step: byLine.get(ch.slug)?.recalled_at ? 'quiz' : 'recall',
    name: checkpointName(part),
    href: checkpointHref(courseId, part),
    label: part.of > 1 ? `${verb} part ${part.number} of ${part.of}` : `${verb} the checkpoint`,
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
 * else is left.
 */
export function walkPath(courseId: string, path: CoursePath, byLine: Map<string, LineProgress>, days?: LessonDays) {
  const units = path.units.map((u) => unitProgress(u, byLine, days));
  const toTake = (s: UnitProgress) => s.parts.find((p) => p.state !== 'passed')!.part;
  let next: PathNext | null = null;
  let later: UnitProgress | null = null;
  for (const s of units) {
    const lesson = s.unit.chapters.find((ch) => !lessonDone(byLine.get(ch.slug)));
    if (lesson) {
      next = lessonNext(courseId, lesson, byLine);
      break;
    }
    if (s.checkpoint === 'open') {
      next = checkpointNext(courseId, toTake(s), byLine);
      break;
    }
    if (s.checkpoint === 'tomorrow') later ??= s;
  }
  return { units, next: next ?? (later ? checkpointNext(courseId, toTake(later), byLine, true) : null) };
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
      : { href: `/openings/${op.id}#sidelines`, label: 'Back to sidelines' };
  }
  if (step === 'learn') return { href: chapterHref(op.id, slug, 'drill'), label: 'Play it back from memory' };
  if (step === 'recall') return { href: chapterHref(op.id, slug, 'quiz'), label: `Next: ${STEP_INFO.quiz.label}` };
  const saved = assumeSaved(byLine, [slug], step === 'drill' ? ['learn', 'drill'] : ['quiz'], now.toISOString());
  return pathNext(op, chs, saved, days, slug);
}
