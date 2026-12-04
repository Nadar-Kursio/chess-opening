'use server';

import { getOpening, hasOpening } from '@/lib/content';
import { chapters, courseProgress } from '@/lib/course';
import { getFun, takeNews } from '@/lib/fun';
import type { Snapshot } from '@/lib/moments';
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
    crowns: fun.totals.fullCrowns,
    courses: fun.totals.coursesFinished,
    chapters: id && progress ? courseProgress(chapters(getOpening(id)), progress.get(id) ?? new Map()).chaptersDone : null,
  };
}
