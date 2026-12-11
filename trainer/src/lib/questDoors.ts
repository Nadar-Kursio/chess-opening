import 'server-only';
import type { courseCard } from './catalog';
import { getToday, nextStep } from './daily';
import { query } from './db';
import { getFun } from './fun';
import { dayIn, learnerTimezone } from './progress';
import { questDoor, type Door, type LearnedChapter, type QuestContext } from './quests';
import { nextWhere, stepWhere } from './today';
import { chapterHref } from './units';

type Card = ReturnType<typeof courseCard>;

/** Where each of today's open quests goes, by quest id. */
export async function questDoors(userId: string): Promise<Map<string, Door | null>> {
  const tz = await learnerTimezone();
  const [fun, today, cleanDrills, touched] = await Promise.all([
    getFun(userId),
    getToday(userId),
    query<{ opening_id: string; line_slug: string }>(
      `select distinct opening_id, line_slug from practice_sessions
        where user_id = $1 and mode = 'drill' and wrong = 0 and hints = 0 and line_slug is not null`,
      [userId],
    ),
    query<{ opening_id: string }>(`select distinct opening_id from practice_sessions where user_id = $1 and day = $2`, [userId, dayIn(tz)]),
  ]);
  const { cards, repertoire, progress, linesOf, days, resume, plan, day, spar } = today;
  const drilledClean = new Set(cleanDrills.map((r) => `${r.opening_id}/${r.line_slug}`));

  const learned: (LearnedChapter & { at: number })[] = cards.flatMap((c) =>
    c.chapters.flatMap((ch) => {
      const p = progress.get(c.summary.id)?.get(ch.slug);
      if (!p?.learned_at) return [];
      return [
        {
          courseId: c.summary.id,
          courseName: c.summary.name,
          chapter: ch.number,
          slug: ch.slug,
          isDrilledClean: drilledClean.has(`${c.summary.id}/${ch.slug}`),
          isAced: p.quiz_best === 100,
          at: new Date(p.learned_at).getTime(),
        },
      ];
    }),
  );
  learned.sort((a, b) => b.at - a.at);

  /** A course's first chapter not yet learned, in path order: a new lesson, whatever comes next on the course. */
  const lessonOf = (c: Card): Door | null => {
    const ch = c.progress.path.units.flatMap((u) => u.chapters).find((x) => !progress.get(c.summary.id)?.get(x.slug)?.learned_at);
    return ch ? { href: chapterHref(c.summary.id, ch.slug, 'learn'), where: stepWhere(c.summary.name, ch.number, 'learn') } : null;
  };
  const stepOf = (c: Card): Door | null => {
    const next = nextStep(c, linesOf(c), days);
    return next ? { href: next.href, where: nextWhere(next) } : null;
  };

  const practisedToday = new Set(touched.map((t) => t.opening_id));
  const started = (c: Card) => progress.has(c.summary.id);
  const untouched = [...cards.filter(started), ...repertoire.filter((c) => !started(c))]
    .filter((c) => !practisedToday.has(c.summary.id))
    .flatMap((c) => stepOf(c) ?? []);

  const plannedItem = plan.find((p) => p.kind !== 'round');
  const ctx: QuestContext = {
    first: plan[0] ? { href: plan[0].href, where: plan[0].where } : null,
    planned: plannedItem ? { href: plannedItem.href, where: plannedItem.where, kind: plannedItem.kind === 'checkpoint' ? 'checkpoint' : 'lesson' } : null,
    lesson: [resume, ...repertoire].flatMap((c) => (c ? (lessonOf(c) ?? []) : []))[0] ?? null,
    learned,
    recall: day.round,
    untouched,
    spar: spar ? { href: spar.href, where: `Opens a sparring game with your ${spar.courseName}` } : null,
  };
  return new Map(fun.quests.map((q) => [q.id, questDoor(q, ctx)]));
}
