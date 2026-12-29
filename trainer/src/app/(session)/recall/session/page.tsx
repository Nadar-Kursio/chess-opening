import RecallSession from '@/components/session/RecallSession';
import { getOpening, hasOpening } from '@/lib/content';
import { chapterOnMap } from '@/lib/courseMap';
import { getDueToday, getHeldToday, getToday } from '@/lib/daily';
import { gameCards } from '@/lib/gameImport';
import { withGames } from '@/lib/gamePrep';
import { chapterNumber } from '@/lib/course';
import { getPausedCourses, getProgress, getSettings, learnedIn } from '@/lib/progress';
import { buildRuns, byLearned, chapterDue } from '@/lib/recall';
import { withWrongMoves } from '@/lib/recallMoves';
import { requirePageUser } from '@/lib/session';
import { afterRound, anotherRound, planAction, roundLimit, todayNextHref } from '@/lib/today';
import ToRecall from './ToRecall';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Recall' };

/** A round of Recall: everything due today, one course's share of it, or one chapter's. */
export default async function RecallSessionPage({ searchParams }: PageProps<'/recall/session'>) {
  const { course, chapter } = await searchParams;
  const courseId = typeof course === 'string' && hasOpening(course) ? course : undefined;
  const op = courseId ? getOpening(courseId) : null;
  const index = op && typeof chapter === 'string' ? op.lines.findIndex((l) => l.slug === chapter) : -1;
  const line = op && index >= 0 ? op.lines[index] : null;
  const query = new URLSearchParams();
  if (courseId) query.set('course', courseId);
  if (line) query.set('chapter', line.slug);
  const here = `/recall/session${query.size ? `?${query}` : ''}`;
  const user = await requirePageUser(here);
  // A chapter that isn't there (renamed by a rebuild, or a stale tab) goes back to its course, not into another round.
  if (typeof chapter === 'string' && !line) return <ToRecall href={op ? `/openings/${op.id}` : '/recall'} />;
  const [settings, progress, fromGames, today, all, held, paused] = await Promise.all([
    getSettings(user.id),
    getProgress(user.id),
    gameCards(user.id),
    getToday(user.id),
    getDueToday(user.id),
    getHeldToday(user.id),
    getPausedCourses(user.id),
  ]);
  // A course out of Recall still has its own round, opened from its page: it asks the course's due moves, as the learner chose it.
  const ofCourse = courseId ? (paused.has(courseId) ? held : all).filter((d) => d.openingId === courseId) : all;
  // A chapter's round asks every move of it that is due: a chapter is short enough for one round.
  const due = op && line ? chapterDue(ofCourse, op, line.slug) : ofCourse;
  const { round, size } = today.day;
  const limit = line ? Infinity : op ? (size ?? Infinity) : roundLimit(round, size);
  const built = buildRuns(due, getOpening, limit, line?.slug);
  const runs = withGames(withWrongMoves(byLearned(built, getOpening, learnedIn(progress)), getOpening), fromGames);
  const asked = runs.reduce((n, run) => n + run.asks.length, 0);
  const remaining = Math.max(0, due.length - asked);
  const then = op ? null : afterRound(today.input, asked, today.day)[0];
  // Back to the course page with the chapter the round came from open, at its Memory block (CourseMap).
  const chapterHref = op && line ? chapterOnMap(op.id, line) : null;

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
      caughtUp={line ? 'Nothing else in this chapter is due.' : undefined}
      title={line ? `Recall · Chapter ${chapterNumber(op!, index)}: ${line.name}` : op ? `Recall · ${op.name}` : 'Recall'}
      isRound={!op}
      closeHref={chapterHref ?? '/recall'}
      againHref={here}
      sound={settings.sound}
      coordinates={settings.coordinates}
    />
  );
}
