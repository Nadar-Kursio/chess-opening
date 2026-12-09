import type { CrownLevel } from './crowns.ts';

/* What a session's end screen celebrates and what it lists. Pure, so tests/moments.test.ts can pin
   the rules: confetti is kept for milestones, and an ordinary session ends calmly. */

/** The learner's standing, read before a session and again once its save lands (`momentSnapshot`). */
export interface Snapshot {
  /** XP from practice alone: badges and quests are left out, since FunNews adds them on its own clock. */
  xp: number;
  level: { level: number; name: string; into: number; span: number };
  streak: number;
  /** Each crowned chapter's level (crowns.ts), by `course/chapter`, across every course. */
  crowns: Record<string, CrownLevel>;
  courses: number;
  /** Chapters finished in the session's course; null when the session has no single course. */
  chapters: number | null;
}

export type Milestone =
  | { kind: 'course' }
  | { kind: 'chapter' }
  /** `chapter` is the chapter that rose highest, as `course/chapter`; `more` counts the others that rose. */
  | { kind: 'crown'; level: CrownLevel; chapter: string; more: number }
  | { kind: 'streak'; days: number }
  | { kind: 'level'; level: number; name: string }
  | { kind: 'best'; score: number };

/** A crowned chapter's names, for the end screen that crowned it. */
export interface CrownedChapter {
  course: string;
  chapter: string;
  /** The chapter's number in its course. */
  number: number;
}

const STREAK_STEPS = [7, 14, 30, 50, 100];

/** 7, 14, 30, 50, 100 days, then every hundred and the full year. */
export function isStreakMilestone(days: number) {
  return STREAK_STEPS.includes(days) || days === 365 || (days > 100 && days % 100 === 0);
}

/**
 * The biggest thing a session moved, if anything: the course over a chapter, a chapter over a crown.
 * A Learn session earns no crown: one it lights shows answers from other sessions, now counted.
 */
export function milestoneOf(before: Snapshot, after: Snapshot, { learn = false }: { learn?: boolean } = {}): Milestone | null {
  if (after.courses > before.courses) return { kind: 'course' };
  if (before.chapters !== null && after.chapters !== null && after.chapters > before.chapters) return { kind: 'chapter' };
  const risen = learn ? [] : Object.entries(after.crowns).filter(([k, level]) => level > (before.crowns[k] ?? 0));
  if (risen.length) {
    const [chapter, level] = risen.reduce((top, r) => (r[1] > top[1] ? r : top));
    return { kind: 'crown', level, chapter, more: risen.length - 1 };
  }
  if (after.streak > before.streak && isStreakMilestone(after.streak)) return { kind: 'streak', days: after.streak };
  if (after.level.level > before.level.level) return { kind: 'level', level: after.level.level, name: after.level.name };
  return null;
}

/** The XP bar's travel across a session: where the level stood before, and where it stands now. */
export function levelTravel(before: Snapshot, after: Snapshot) {
  const to = after.level.span ? after.level.into / after.level.span : 0;
  const gained = Math.max(0, after.xp - before.xp);
  const from = after.level.level > before.level.level ? 0 : Math.max(0, (after.level.into - gained) / (after.level.span || 1));
  return { gained, from: Math.min(from, to), to };
}

/** When Recall asks a move again, in words. */
export function interval(days: number) {
  if (days <= 1) return 'tomorrow';
  if (days < 14) return `in ${days} days`;
  if (days < 60) return `in ${Math.round(days / 7)} weeks`;
  if (days < 365) return `in ${Math.round(days / 30)} months`;
  return 'in a year';
}

export interface Scheduled {
  num: string;
  hit: boolean;
  /** Days until it's asked again; null when the grade wasn't saved. */
  days: number | null;
  /** Already graded today, so the schedule didn't move. */
  repeat: boolean;
}

export interface ComesBack {
  label: string;
  note: string;
  when: string;
  hit: boolean;
  /** A miss's place in the answers, so the screen can link it to its lesson. */
  at?: number;
}

/** A Recall round's answers as the end screen lists them: each miss on its own, the finds grouped by when they're due. */
export function comesBack(answers: Scheduled[]): ComesBack[] {
  const saved = answers.filter((a) => a.days !== null && !a.repeat);
  const misses = answers.flatMap((a, at) =>
    !a.hit && a.days !== null && !a.repeat ? [{ label: a.num, note: 'Missed on the first try', when: interval(a.days), hit: false, at }] : [],
  );
  const groups = new Map<string, Scheduled[]>();
  for (const a of saved.filter((x) => x.hit).sort((x, y) => x.days! - y.days!)) {
    const when = interval(a.days!);
    groups.set(when, [...(groups.get(when) ?? []), a]);
  }
  const finds = [...groups].map(([when, list]) => ({
    label: list.length === 1 ? list[0].num : `${list.length} moves`,
    note: 'Found on the first try',
    when,
    hit: true,
  }));
  const repeats = answers.filter((a) => a.repeat).length;
  return [
    ...misses,
    ...finds,
    ...(repeats
      ? [{ label: repeats === 1 ? '1 move' : `${repeats} moves`, note: 'Already asked today, so no change', when: 'as before', hit: true }]
      : []),
  ];
}
