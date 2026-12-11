import { STEP_INFO, courseProgress, sidelineLine, stepColumn, type Chapter, type LineProgress, type StepKind } from './course.ts';
import { dayIn } from './dueDays.ts';
import type { Opening, Stage, Tier } from './types.ts';

/* A course's path: its chapters in units, one per authored stage (`progression.stages`), taken
   breadth first. A chapter belongs to the stage of its tier; a tier the course has no stage for
   joins the nearest earlier stage, so a trap course with only a Foundation stage is one unit.
   Stages no chapter belongs to are not lessons: they close the path as ways to keep going.
   Each unit is a lesson (Learn, then Drill) per chapter and one checkpoint: every chapter's line
   from memory (Test) and its quiz. Pure, so tests/units.test.ts runs it over every shipped course. */

const TIERS: Tier[] = ['Foundation', 'Structure', 'Plans', 'Mastery'];

export interface Unit {
  /** The stage's tier, lowercased: the checkpoint's address. */
  key: string;
  number: number;
  stage: Stage;
  chapters: Chapter[];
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
    if (own.length) units.push({ key: stage.tier.toLowerCase(), number: units.length + 1, stage, chapters: own });
    else after.push(stage);
  }
  return { units, after };
}

export const unitByKey = (path: CoursePath, key: string) => path.units.find((u) => u.key === key) ?? null;

export const unitName = (unit: Unit) => unit.stage.tier;

export const checkpointHref = (courseId: string, unit: Pick<Unit, 'key'>) => `/openings/${courseId}/checkpoint/${unit.key}`;

/** A chapter step's page. Sent from a checkpoint (`from`), the step hands back to it when done. */
export function chapterHref(courseId: string, slug: string, step: StepKind, from?: Pick<Unit, 'key'>) {
  return `/openings/${courseId}/${slug}/${step}${from ? `?checkpoint=${from.key}` : ''}`;
}

/** The checkpoint a step page was sent from, by the `?checkpoint=` chapterHref wrote. */
export const checkpointFrom = (path: CoursePath, param: unknown) => (typeof param === 'string' ? unitByKey(path, param) : null);

/** Quiz positions a checkpoint asks of each chapter: five keeps the quiz's 80% pass mark at one slip. */
export const CHECKPOINT_QUIZ = 5;

/** What a unit's checkpoint still asks: the chapters whose line from memory hasn't passed, and those whose quiz hasn't. */
export function checkpointAsks(unit: Unit, byLine: Map<string, LineProgress>) {
  return {
    lines: unit.chapters.filter((ch) => !byLine.get(ch.slug)?.recalled_at),
    quizzes: unit.chapters.filter((ch) => !byLine.get(ch.slug)?.quizzed_at),
  };
}

/* ---------- where the learner is on it ---------- */

/** The learner's calendar, for "best tomorrow": a checkpoint waits a night after the unit's last lesson. */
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

/** `waiting` for lessons, `tomorrow` when the last of them was today, `open`, or `passed`. */
export type CheckpointState = 'waiting' | 'tomorrow' | 'open' | 'passed';

export interface UnitProgress {
  unit: Unit;
  learned: number;
  /** Chapters whose line and quiz have both passed. */
  passed: number;
  checkpoint: CheckpointState;
  /** Some of the checkpoint has passed, but not all of it. */
  isStarted: boolean;
}

interface NextBase {
  /** The chapter, and its first step not done: for a checkpoint, its first chapter still to pass. */
  slug: string;
  step: StepKind;
  name: string;
  href: string;
  /** The words on the button that goes there. */
  label: string;
}

export type PathNext =
  | (NextBase & { kind: 'lesson' })
  /** `isTomorrow`: every lesson is done but the last was today, so the checkpoint is best left for tomorrow. */
  | (NextBase & { kind: 'checkpoint'; unit: Unit; isTomorrow: boolean });

/** The path's next thing if it is something for today: a checkpoint best left for tomorrow isn't. */
export const forToday = (next: PathNext | null) => (next && !(next.kind === 'checkpoint' && next.isTomorrow) ? next : null);

function unitProgress(unit: Unit, byLine: Map<string, LineProgress>, days?: LessonDays): UnitProgress {
  const rows = unit.chapters.map((ch) => byLine.get(ch.slug));
  const learned = rows.filter(lessonDone).length;
  const passed = rows.filter(checkpointDone).length;
  const isStarted = passed < rows.length && rows.some((p) => p?.recalled_at || p?.quizzed_at);
  const all = unit.chapters.length;
  const checkpoint: CheckpointState =
    passed === all ? 'passed' : learned < all ? 'waiting' : days && lastLessonDay(rows, days) === days.today ? 'tomorrow' : 'open';
  return { unit, learned, passed, checkpoint, isStarted };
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

/** A lesson or a checkpoint finished today: `key` is the chapter's slug or the unit's key, `at` when, `chapter` the lesson's number on the path. */
export type PathFinish = { kind: 'lesson'; key: string; name: string; chapter: number; at: Date } | { kind: 'checkpoint'; key: string; name: string; at: Date };

/** A unit's checkpoint as finished, when its last line or quiz passed. */
function checkpointFinish(unit: Unit, byLine: Map<string, LineProgress>): PathFinish {
  const at = Math.max(...unit.chapters.flatMap((ch) => [byLine.get(ch.slug)!.recalled_at, byLine.get(ch.slug)!.quizzed_at]).map((t) => new Date(t!).getTime()));
  return { kind: 'checkpoint', key: unit.key, name: `${unitName(unit)} checkpoint`, at: new Date(at) };
}

/**
 * What the course finished today, the day's one lesson and any more: a chapter's lesson finished
 * today (its Drill passed) or a unit's checkpoint passed today. A sideline's Drill, one checkpoint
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
    const rows = u.chapters.map((ch) => byLine.get(ch.slug));
    if (!rows.every(checkpointDone) || !rows.some((p) => isToday(p!.recalled_at) || isToday(p!.quizzed_at))) return lessons;
    return [...lessons, checkpointFinish(u, byLine)];
  });
}

/** A lesson as the path's next thing: its Learn, or its Drill once learned. */
function lessonNext(courseId: string, ch: Pick<Chapter, 'slug' | 'name'>, byLine: Map<string, LineProgress>): PathNext {
  const isLearned = !!byLine.get(ch.slug)?.learned_at;
  const step = isLearned ? 'drill' : 'learn';
  return { kind: 'lesson', slug: ch.slug, step, name: ch.name, href: chapterHref(courseId, ch.slug, step), label: isLearned ? 'Continue the lesson' : 'Start the lesson' };
}

/** A unit's checkpoint as the path's next thing, from its first chapter still to pass. */
function checkpointNext(courseId: string, unit: Unit, byLine: Map<string, LineProgress>, isTomorrow = false): PathNext {
  const rows = unit.chapters.map((c) => byLine.get(c.slug));
  const ch = unit.chapters.find((c) => !checkpointDone(byLine.get(c.slug)))!;
  const isStarted = rows.some((p) => p?.recalled_at || p?.quizzed_at);
  return {
    kind: 'checkpoint',
    unit,
    isTomorrow,
    slug: ch.slug,
    step: byLine.get(ch.slug)?.recalled_at ? 'quiz' : 'recall',
    name: `${unitName(unit)} checkpoint`,
    href: checkpointHref(courseId, unit),
    label: isStarted ? 'Finish the checkpoint' : 'Take the checkpoint',
  };
}

/**
 * Where the day's recorded lesson or checkpoint stands now: still to do, as the step it is at, or
 * done, as its finish. Null if the course no longer has it.
 */
export function pathItem(
  courseId: string,
  path: CoursePath,
  byLine: Map<string, LineProgress>,
  item: { kind: 'lesson' | 'checkpoint'; key: string },
): { next: PathNext } | { finish: PathFinish } | null {
  if (item.kind === 'lesson') {
    const ch = path.units.flatMap((u) => u.chapters).find((c) => c.slug === item.key);
    if (!ch) return null;
    const p = byLine.get(ch.slug);
    if (lessonDone(p)) return { finish: { kind: 'lesson', key: ch.slug, name: ch.name, chapter: ch.number, at: new Date(p!.drilled_at!) } };
    return { next: lessonNext(courseId, ch, byLine) };
  }
  const unit = unitByKey(path, item.key);
  if (!unit) return null;
  if (unit.chapters.every((ch) => checkpointDone(byLine.get(ch.slug)))) return { finish: checkpointFinish(unit, byLine) };
  return { next: checkpointNext(courseId, unit, byLine) };
}

/**
 * Every unit's state and the one next thing: the first lesson not done in path order, or an open
 * checkpoint before the lessons after it. A checkpoint best left until tomorrow lets the path go
 * on to the next lesson, and comes back as the next thing, marked `isTomorrow`, only when nothing
 * else is left.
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
      next = checkpointNext(courseId, s.unit, byLine);
      break;
    }
    if (s.checkpoint === 'tomorrow') later ??= s;
  }
  return { units, next: next ?? (later ? checkpointNext(courseId, later.unit, byLine, true) : null) };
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
