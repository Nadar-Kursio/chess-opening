'use server';

import { getOpening, hasOpening } from '@/lib/content';
import { chapterNumber, courseProgress } from '@/lib/course';
import { getFun, takeNews } from '@/lib/fun';
import type { CrownedChapter, Snapshot } from '@/lib/moments';
import { getProgress, getPulse } from '@/lib/progress';
import { requireUser } from '@/lib/session';

/** Badges, quests and level-ups the learner hasn't been shown, each handed out once. */
export async function claimNews() {
  const user = await requireUser();
  return (await takeNews(user.id)).news;
}

/** Where the learner stands, read either side of a session so its end screen can show what moved. */
export async function momentSnapshot(openingId: string | null): Promise<Snapshot> {
  const user = await requireUser();
  const id = openingId && hasOpening(openingId) ? openingId : null;
  const [fun, pulse, progress] = await Promise.all([getFun(user.id), getPulse(user.id), id ? getProgress(user.id, id) : null]);
  const { level, name, into, span } = fun.level;
  return {
    xp: fun.practiceXp,
    level: { level, name, into, span },
    streak: pulse.streak,
    crowns: fun.crowns,
    courses: fun.totals.coursesFinished,
    chapters: id && progress ? courseProgress(getOpening(id), progress.get(id) ?? new Map()).chaptersDone : null,
  };
}

/** The names of a chapter keyed `course/chapter`, as momentSnapshot's crowns are. */
export async function crownedChapter(key: string): Promise<CrownedChapter | null> {
  await requireUser();
  const [id, ...rest] = key.split('/');
  const slug = rest.join('/');
  if (!hasOpening(id)) return null;
  const op = getOpening(id);
  const index = op.lines.findIndex((l) => l.slug === slug);
  return index < 0 ? null : { course: op.name, chapter: op.lines[index].name, number: chapterNumber(op, index) };
}
