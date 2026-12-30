import RecallSession from '@/components/session/RecallSession';
import { getOpening, hasOpening } from '@/lib/content';
import { chapterOnMap, lessonOnPage } from '@/lib/courseMap';
import { getDueToday, getHeldToday, getToday } from '@/lib/daily';
import { gameCards } from '@/lib/gameImport';
import { withGames } from '@/lib/gamePrep';
import { chapterNumber, sidelineHref, sidelineName, sidelineOf } from '@/lib/course';
import { getPausedCourses, getProgress, getSettings, learnedIn, learnerTimezone } from '@/lib/progress';
import { buildRuns, byLearned, chapterDue } from '@/lib/recall';
import { chaptersFirst } from '@/lib/round';
import { withWrongMoves } from '@/lib/recallMoves';
import { requirePageUser } from '@/lib/session';
import { afterRound, anotherRound, planAction, roundLimit, todayNextHref } from '@/lib/today';
import ToRecall from './ToRecall';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Recall' };

/** A round of Recall: everything due today, one course's share of it, or one chapter's or sideline's (`chapter`). */
export default async function RecallSessionPage({ searchParams }: PageProps<'/recall/session'>) {
  const { course, chapter } = await searchParams;
  const courseId = typeof course === 'string' && hasOpening(course) ? course : undefined;
  const op = courseId ? getOpening(courseId) : null;
  const index = op && typeof chapter === 'string' ? op.lines.findIndex((l) => l.slug === chapter) : -1;
  const sideline = op && typeof chapter === 'string' && index < 0 ? sidelineOf(op, chapter) : undefined;
  const line = op && index >= 0 ? op.lines[index] : (sideline?.line ?? null);
  const query = new URLSearchParams();
  if (courseId) query.set('course', courseId);
  if (line) query.set('chapter', line.slug);
  const here = `/recall/session${query.size ? `?${query}` : ''}`;
  const user = await requirePageUser(here);
  // A chapter that isn't there (renamed by a rebuild, or a stale tab) goes back to its course, not into another round.
  if (typeof chapter === 'string' && !line) return <ToRecall href={op ? `/openings/${op.id}` : '/recall'} />;
  const [settings, progress, fromGames, today, all, held, paused, tz] = await Promise.all([
    getSettings(user.id),
    getProgress(user.id),
    gameCards(user.id),
    getToday(user.id),
    getDueToday(user.id),
    getHeldToday(user.id),
    getPausedCourses(user.id),
    learnerTimezone(),
  ]);
  // A course out of Recall still has its own round, opened from its page: it asks the course's due moves, as the learner chose it.
  const ofCourse = courseId ? (paused.has(courseId) ? held : all).filter((d) => d.openingId === courseId) : all;
  // A chapter's or a sideline's round asks every move of it that is due, out of Recall or not: it is short enough for one round, and opened on purpose.
  const learned = learnedIn(progress);
  const due = op && line ? chapterDue([...all, ...held], op, line.slug, (slug) => learned(op.id, slug)) : ofCourse;
  const { round, size } = today.day;
  const limit = line ? Infinity : op ? (size ?? Infinity) : roundLimit(round, size);
  const built = buildRuns(chaptersFirst(due, limit, getOpening, learned), getOpening, limit, line?.slug);
  const learnedOn = (openingId: string, slugs: string[]) => {
    const times = slugs.flatMap((slug) => {
      const at = progress.get(openingId)?.get(slug)?.learned_at;
      return at ? [new Date(at).getTime()] : [];
    });
    return times.length ? new Date(Math.min(...times)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: tz }) : null;
  };
  const named = byLearned(built, getOpening, learned, learnedOn).map((run) => ({
    ...run,
    asks: run.asks.map((a) => (a.where && a.isLearned ? { ...a, lessonHref: lessonOnPage(run.openingId, a.where) } : a)),
  }));
  const runs = withGames(withWrongMoves(named, getOpening), fromGames);
  const asked = runs.reduce((n, run) => n + run.asks.length, 0);
  const remaining = Math.max(0, due.length - asked);
  const then = op ? null : afterRound(today.input, asked, today.day)[0];
  // Back to the course page with the chapter the round came from open, at its Memory block (CourseMap), or the sideline's row.
  const chapterHref = op && line ? (sideline ? sidelineHref(op.id, sideline.slug) : chapterOnMap(op.id, line)) : null;

  // Rendered even with nothing due: saving a round refreshes this page, and a round that just used
  // up the day's cards keeps its summary. Only a round that starts empty goes to the caught-up page.
  return (
    <RecallSession
      runs={runs}
      empty={<ToRecall href={chapterHref ?? '/recall'} />}
      remaining={remaining}
      daily={
        op
          ? undefined
          : {
              next: !then
                ? null
                : then.kind === 'round'
                  ? { ...planAction(then), isRound: true }
                  : { label: planAction(then).label, href: todayNextHref('round'), reload: true, isRound: false },
              another: anotherRound(Math.min(remaining, size ?? remaining)),
              was: round.left ? 'That was today’s round.' : round.second ? 'That was today’s second round.' : 'That was an extra round.',
            }
      }
      caughtUp={line ? `Nothing else in this ${sideline ? 'sideline' : 'chapter'} is due.` : undefined}
      title={
        sideline ? `Recall · ${sidelineName(op!, sideline)}` : line ? `Recall · Chapter ${chapterNumber(op!, index)}: ${line.name}` : op ? `Recall · ${op.name}` : 'Recall'
      }
      isRound={!op}
      closeHref={chapterHref ?? '/recall'}
      againHref={here}
      sound={settings.sound}
      coordinates={settings.coordinates}
    />
  );
}
