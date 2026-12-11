import 'server-only';
import { cache } from 'react';
import { dueCards, endOfDay, syncDeck } from './cards';
import { courseCard, courses } from './catalog';
import { getClub, getOpening } from './content';
import { sidesTaught, type LineProgress } from './course';
import { query } from './db';
import { getFun } from './fun';
import { dayIn, getProgress, getSettings, lastOpening, learnerTimezone } from './progress';
import { questDoor, type Door, type LearnedChapter, type QuestContext } from './quests';
import { afterLesson, checkpointMinutes, nextWhere, pathDone, roundsDone, stepMinutes, stepWhere, todayPlan, todayRound, type NextStep, type TodayInput } from './today';
import { chapterHref, checkpointAsks, finishedToday, forToday, lessonDays, type LessonDays, type NextLink } from './units';

/* The learner's day, read once per request: what is left of today's Recall round, the Today plan
   and where each open quest goes. Home, the Recall page, the Recall session's end screen and the
   nav badge all read it here, so they agree on what comes next. */

type Card = ReturnType<typeof courseCard>;

/** The due cards today's Recall can ask, most likely forgotten first: the round's count and its session read the same list. */
export const getDueToday = cache(async (userId: string) => {
  const tz = await learnerTimezone();
  return dueCards(userId, endOfDay(tz), dayIn(tz));
});

/** Today's Recall round: the size the learner chose, what is due and what they have answered since their day began, and when. */
export const getRecallDay = cache(async (userId: string) => {
  const tz = await learnerTimezone();
  const [settings, due, answers, graded] = await Promise.all([
    getSettings(userId),
    getDueToday(userId),
    query<{ reviewed_at: Date }>(
      `select reviewed_at from review_log
        where user_id = $1 and from_recall and reviewed_at > now() - interval '2 days'
          and (reviewed_at at time zone $2)::date = $3::date
        order by reviewed_at`,
      [userId, tz, dayIn(tz)],
    ),
    // A card was due today when the review before this one set it due by tonight, or it had none.
    query<{ n: number }>(
      `select count(*)::int as n from review_log r
        where r.user_id = $1 and not r.from_recall and r.reviewed_at > now() - interval '2 days'
          and (r.reviewed_at at time zone $2)::date = $3::date
          and coalesce(
                (select p.due from review_log p
                  where p.user_id = r.user_id and p.opening_id = r.opening_id and p.position_key = r.position_key and p.reviewed_at < r.reviewed_at
                  order by p.reviewed_at desc limit 1),
                '-infinity') <= $4`,
      [userId, tz, dayIn(tz), endOfDay(tz)],
    ),
  ]);
  const day = { due: due.length, answered: answers.length, graded: graded[0]?.n ?? 0, size: settings.recall_round };
  return { ...day, round: todayRound(day), answeredAt: answers.map((a) => new Date(a.reviewed_at).getTime()) };
});

const isTrap = (c: Card) => c.summary.section === 'traps';

function nextStep(card: Card, byLine: Map<string, LineProgress>, days: LessonDays): NextStep | null {
  const next = forToday(card.progress.next);
  if (!next) return null;
  const op = getOpening(card.summary.id);
  const ch = card.chapters.find((c) => c.slug === next.slug)!;
  const learnedAt = byLine.get(next.slug)?.learned_at;
  const base = {
    courseId: op.id,
    courseName: card.summary.name,
    kind: next.kind,
    chapter: ch.number,
    chapterName: next.name,
    step: next.step,
    isLearnedToday: next.kind === 'lesson' && next.step === 'drill' && !!learnedAt && days.dayOf(learnedAt) === days.today,
    href: next.href,
    label: next.label,
  };
  if (next.kind === 'checkpoint') return { ...base, minutes: checkpointMinutes(checkpointAsks(next.unit, byLine)) };
  const line = op.lines[ch.index];
  return { ...base, minutes: stepMinutes(next.step, { plies: line.plies.length - 1 - (line.start ?? 0), yourMoves: ch.yourMoves }) };
}

/** Home's Today: the course to pick up, the plan, and the numbers behind it. */
export const getToday = cache(async (userId: string) => {
  await syncDeck(userId);
  const tz = await learnerTimezone();
  const [progress, recent, day, due] = await Promise.all([getProgress(userId), lastOpening(userId), getRecallDay(userId), getDueToday(userId)]);
  const days = lessonDays(tz);
  const cards = courses().map((o) => courseCard(o, progress.get(o.id), days));
  const repertoire = cards.filter((c) => !isTrap(c));
  // Pick up the course of the last lesson or step, else a course already started, else the first repertoire course with something for today.
  const hasToday = (c: Card) => !!forToday(c.progress.next);
  const resume =
    cards.find((c) => c.summary.id === recent && hasToday(c)) ??
    cards.find((c) => progress.has(c.summary.id) && hasToday(c)) ??
    repertoire.find(hasToday) ??
    null;
  const names = new Map(cards.map((c) => [c.summary.id, c.summary.name]));
  const onPath = cards.flatMap((c) => finishedToday(c.progress.path, progress.get(c.summary.id) ?? new Map(), days).map((f) => pathDone(c.summary.name, f)));
  const input: TodayInput = {
    round: day.round,
    dueCourses: [...new Set(due.map((d) => d.openingId))].map((id) => names.get(id)!),
    next: resume ? nextStep(resume, progress.get(resume.summary.id) ?? new Map(), days) : null,
    done: [...roundsDone(day, day.answeredAt), ...onPath].sort((a, b) => a.at - b.at),
  };
  const sparCourse = resume ?? cards.find((c) => c.summary.id === recent) ?? null;
  const hasLearned = (c: Card) => [...(progress.get(c.summary.id)?.values() ?? [])].some((l) => l.learned_at);
  const spar =
    sparCourse && hasLearned(sparCourse) && getClub(sparCourse.summary.id)
      ? {
          href:
            sidesTaught(getOpening(sparCourse.summary.id)).length > 1
              ? `/play/spar/${sparCourse.summary.id}?side=${sparCourse.summary.orientation}`
              : `/play/spar/${sparCourse.summary.id}`,
          courseName: sparCourse.summary.name,
        }
      : null;
  return { cards, repertoire, progress, recent, resume, day, input, plan: todayPlan(input), spar };
});

/**
 * Where the end of a lesson or a checkpoint goes: the day's lesson is done, so on to what is left of
 * today's Recall, else "Done for today", with the course's next thing (`path`) beside it. `asked`
 * are the positions the session grades, which leave today's round once it is saved.
 */
export async function onward(userId: string, path: NextLink | null, asked: Iterable<string>) {
  const [today, day, due] = await Promise.all([getToday(userId), getRecallDay(userId), getDueToday(userId)]);
  const graded = new Set(asked);
  const left = due.filter((d) => !graded.has(d.key)).length;
  const round = todayRound({ due: left, answered: day.answered, graded: day.graded + due.length - left, size: day.size });
  return afterLesson({ ...today.input, round }, path);
}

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
  const { cards, repertoire, progress, resume, input, plan, day, spar } = today;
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
    const next = nextStep(c, progress.get(c.summary.id) ?? new Map(), lessonDays(tz));
    return next ? { href: next.href, where: nextWhere(next) } : null;
  };

  const practisedToday = new Set(touched.map((t) => t.opening_id));
  const started = (c: Card) => progress.has(c.summary.id);
  const untouched = [...cards.filter(started), ...repertoire.filter((c) => !started(c))]
    .filter((c) => !practisedToday.has(c.summary.id))
    .flatMap((c) => stepOf(c) ?? []);

  const lesson = plan.find((p) => p.kind !== 'round');
  const ctx: QuestContext = {
    planned: lesson && input.next ? { href: lesson.href, where: lesson.where, kind: input.next.kind } : null,
    lesson: [resume, ...repertoire].flatMap((c) => (c ? (lessonOf(c) ?? []) : []))[0] ?? null,
    learned,
    recall: day.round,
    untouched,
    spar: spar ? { href: spar.href, where: `Opens a sparring game with your ${spar.courseName}` } : null,
  };
  return new Map(fun.quests.map((q) => [q.id, questDoor(q, ctx)]));
}
