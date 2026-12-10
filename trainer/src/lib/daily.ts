import 'server-only';
import { cache } from 'react';
import { countDue, dueCards, endOfDay, syncDeck } from './cards';
import { courseCard, courses } from './catalog';
import { getOpening } from './content';
import { lineBySlug } from './course';
import { query } from './db';
import { getFun } from './fun';
import { dayIn, getProgress, getSettings, lastOpening, learnerTimezone } from './progress';
import { questDoor, type Door, type LearnedChapter, type QuestContext } from './quests';
import { chapterHref, nextHref, stepMinutes, stepWhere, todayPlan, todayRound, type NextStep, type TodayInput } from './today';

/* The learner's day, read once per request: what is left of today's Recall round, the Today plan
   and where each open quest goes. Home, the Recall page, the Recall session's end screen and the
   nav badge all read it here, so they agree on what comes next. */

type Card = ReturnType<typeof courseCard>;

/** Today's Recall round: the size the learner chose, what is due and what they have answered. */
export const getRecallDay = cache(async (userId: string) => {
  const tz = await learnerTimezone();
  const end = endOfDay(tz);
  const [settings, due, answered] = await Promise.all([
    getSettings(userId),
    countDue(userId, end),
    query<{ n: number }>(`select count(*)::int as n from review_log where user_id = $1 and from_recall and reviewed_at >= $2`, [
      userId,
      new Date(end.getTime() - 86_400_000),
    ]),
  ]);
  const day = { due, answered: answered[0]?.n ?? 0, size: settings.recall_round };
  return { ...day, round: todayRound(day) };
});

const isTrap = (c: Card) => c.summary.section === 'traps';

function nextStep(card: Card): NextStep | null {
  const next = card.progress.next;
  if (!next) return null;
  const line = lineBySlug(getOpening(card.summary.id), next.slug);
  const chapter = card.chapters.findIndex((ch) => ch.slug === next.slug);
  return {
    courseId: card.summary.id,
    courseName: card.summary.name,
    chapter,
    chapterName: next.name,
    step: next.step,
    href: nextHref(card.summary.id, next),
    minutes: stepMinutes(next.step, { plies: line ? line.plies.length - 1 - (line.start ?? 0) : 0, yourMoves: card.chapters[chapter]?.yourMoves ?? 0 }),
  };
}

/** Home's Today: the course to pick up, the plan, and the numbers behind it. */
export const getToday = cache(async (userId: string) => {
  await syncDeck(userId);
  const [progress, recent, tz, day] = await Promise.all([getProgress(userId), lastOpening(userId), learnerTimezone(), getRecallDay(userId)]);
  const due = await dueCards(userId, endOfDay(tz));
  const cards = courses().map((o) => courseCard(o, progress.get(o.id)));
  const repertoire = cards.filter((c) => !isTrap(c));
  // Pick up where the learner left off, else the first repertoire course with a step to do.
  const resume = cards.find((c) => c.summary.id === recent && c.progress.next) ?? repertoire.find((c) => c.progress.next) ?? null;
  const names = new Map(cards.map((c) => [c.summary.id, c.summary.name]));
  const input: TodayInput = {
    round: day.round,
    dueCourses: [...new Set(due.map((d) => d.openingId))].map((id) => names.get(id)!),
    next: resume ? nextStep(resume) : null,
  };
  return { cards, repertoire, progress, recent, resume, day, input, plan: todayPlan(input) };
});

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
  const { cards, repertoire, progress, resume, plan, day } = today;
  const drilledClean = new Set(cleanDrills.map((r) => `${r.opening_id}/${r.line_slug}`));

  const learned: (LearnedChapter & { at: number })[] = cards.flatMap((c) =>
    c.chapters.flatMap((ch) => {
      const p = progress.get(c.summary.id)?.get(ch.slug);
      if (!p?.learned_at) return [];
      return [
        {
          courseId: c.summary.id,
          courseName: c.summary.name,
          chapter: ch.index,
          slug: ch.slug,
          isDrilledClean: drilledClean.has(`${c.summary.id}/${ch.slug}`),
          isAced: p.quiz_best === 100,
          at: new Date(p.learned_at).getTime(),
        },
      ];
    }),
  );
  learned.sort((a, b) => b.at - a.at);

  /** A course's first chapter not yet learned: a new lesson, whatever step the course is on. */
  const lessonOf = (c: Card): Door | null => {
    const next = c.progress.next;
    if (next?.step === 'learn') return { href: nextHref(c.summary.id, next), where: stepWhere(c.summary.name, c.chapters.findIndex((ch) => ch.slug === next.slug), 'learn') };
    const ch = c.chapters.find((x) => !progress.get(c.summary.id)?.get(x.slug)?.learned_at);
    return ch ? { href: chapterHref(c.summary.id, ch.slug, 'learn'), where: stepWhere(c.summary.name, ch.index, 'learn') } : null;
  };
  const stepOf = (c: Card): Door | null => {
    const next = nextStep(c);
    return next ? { href: next.href, where: stepWhere(next.courseName, next.chapter, next.step) } : null;
  };

  const practisedToday = new Set(touched.map((t) => t.opening_id));
  const started = (c: Card) => progress.has(c.summary.id);
  const untouched = [...cards.filter(started), ...repertoire.filter((c) => !started(c))]
    .filter((c) => !practisedToday.has(c.summary.id))
    .flatMap((c) => stepOf(c) ?? []);

  const ctx: QuestContext = {
    first: plan[0] ? { href: plan[0].href, where: plan[0].where } : null,
    lesson: [resume, ...repertoire].flatMap((c) => (c ? (lessonOf(c) ?? []) : []))[0] ?? null,
    learned,
    recall: day.round,
    untouched,
  };
  return new Map(fun.quests.map((q) => [q.id, questDoor(q, ctx)]));
}
