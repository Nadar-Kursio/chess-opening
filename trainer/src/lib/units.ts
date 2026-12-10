import type { Chapter, LineProgress, StepKind } from './course.ts';
import type { Stage, Tier } from './types.ts';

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

export const checkpointHref = (courseId: string, unit: Pick<Unit, 'key'>) => `/openings/${courseId}/checkpoint/${unit.key}`;

export const unitName = (unit: Unit) => unit.stage.tier;

/** Quiz positions a checkpoint asks of each chapter: five keeps the quiz's 80% pass mark at one slip. */
export const CHECKPOINT_QUIZ = 5;

/* ---------- where the learner is on it ---------- */

/** The learner's calendar, for "best tomorrow": a checkpoint waits a night after the unit's last lesson. */
export interface LessonDays {
  /** Today in the learner's timezone, YYYY-MM-DD. */
  today: string;
  dayOf: (at: Date | string) => string;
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
  started: boolean;
}

export interface PathNext {
  kind: 'lesson' | 'checkpoint';
  /** The chapter, and its first step not done: for a checkpoint, its first chapter still to pass. */
  slug: string;
  step: StepKind;
  name: string;
  href: string;
  /** The words on the button that goes there. */
  label: string;
}

function unitProgress(unit: Unit, byLine: Map<string, LineProgress>, days?: LessonDays): UnitProgress {
  const rows = unit.chapters.map((ch) => byLine.get(ch.slug));
  const learned = rows.filter(lessonDone).length;
  const passed = rows.filter(checkpointDone).length;
  const started = passed < rows.length && rows.some((p) => p?.recalled_at || p?.quizzed_at);
  const all = unit.chapters.length;
  const checkpoint: CheckpointState =
    passed === all ? 'passed' : learned < all ? 'waiting' : days && lastLessonDay(rows, days) === days.today ? 'tomorrow' : 'open';
  return { unit, learned, passed, checkpoint, started };
}

/** The day of the latest lesson among the chapters the checkpoint still has to ask. */
function lastLessonDay(rows: (LineProgress | undefined)[], days: LessonDays) {
  let last = '';
  for (const p of rows) {
    if (!p || checkpointDone(p)) continue;
    for (const at of [p.learned_at, p.drilled_at]) {
      const day = at ? days.dayOf(at) : '';
      if (day > last) last = day;
    }
  }
  return last;
}

/**
 * Every unit's state and the one next thing: the first lesson not done in path order, or an open
 * checkpoint before the lessons after it. A checkpoint best left until tomorrow lets the path go
 * on to the next lesson, and comes back as the next thing only when nothing else is left.
 */
export function walkPath(courseId: string, path: CoursePath, byLine: Map<string, LineProgress>, days?: LessonDays) {
  const units = path.units.map((u) => unitProgress(u, byLine, days));
  const checkpointNext = (s: UnitProgress): PathNext => {
    const ch = s.unit.chapters.find((c) => !checkpointDone(byLine.get(c.slug)))!;
    return {
      kind: 'checkpoint',
      slug: ch.slug,
      step: byLine.get(ch.slug)?.recalled_at ? 'quiz' : 'recall',
      name: `${unitName(s.unit)} checkpoint`,
      href: checkpointHref(courseId, s.unit),
      label: s.started ? 'Finish the checkpoint' : 'Take the checkpoint',
    };
  };
  let next: PathNext | null = null;
  let later: UnitProgress | null = null;
  for (const s of units) {
    const lesson = s.unit.chapters.find((ch) => !lessonDone(byLine.get(ch.slug)));
    if (lesson) {
      const learnt = !!byLine.get(lesson.slug)?.learned_at;
      const step = learnt ? 'drill' : 'learn';
      next = {
        kind: 'lesson',
        slug: lesson.slug,
        step,
        name: lesson.name,
        href: `/openings/${courseId}/${lesson.slug}/${step}`,
        label: learnt ? 'Continue the lesson' : 'Start the lesson',
      };
      break;
    }
    if (s.checkpoint === 'open') {
      next = checkpointNext(s);
      break;
    }
    if (s.checkpoint === 'tomorrow') later ??= s;
  }
  return { units, next: next ?? (later ? checkpointNext(later) : null) };
}
