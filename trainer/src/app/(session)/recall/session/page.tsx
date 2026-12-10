import RecallSession from '@/components/session/RecallSession';
import { dueCards, endOfDay } from '@/lib/cards';
import { getOpening, hasOpening } from '@/lib/content';
import { mapAtParam } from '@/lib/courseMap';
import { getToday } from '@/lib/daily';
import { gameCards } from '@/lib/gameImport';
import { withGames } from '@/lib/gamePrep';
import { getProgress, getSettings, learnedIn, learnerTimezone } from '@/lib/progress';
import { buildRuns, byLearned, chapterDue } from '@/lib/recall';
import { withWrongMoves } from '@/lib/recallMoves';
import { requirePageUser } from '@/lib/session';
import { afterRound } from '@/lib/today';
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
  const [tz, settings, progress, fromGames, today] = await Promise.all([
    learnerTimezone(),
    getSettings(user.id),
    getProgress(user.id),
    gameCards(user.id),
    getToday(user.id),
  ]);
  const all = await dueCards(user.id, endOfDay(tz), courseId);
  // A chapter's round asks every move of it that is due: a chapter is short enough for one round.
  const due = op && line ? chapterDue(all, op, line.slug) : all;
  const { round, size } = today.day;
  const roundSize = size ?? Infinity;
  // The day's round asks what is left of it, then a backlog's second round, then a round of the learner's size.
  const limit = line ? Infinity : op ? roundSize : round.left || round.second || roundSize;
  const built = buildRuns(due, getOpening, limit, line?.slug);
  const runs = withGames(withWrongMoves(byLearned(built, getOpening, learnedIn(progress)), getOpening), fromGames);
  const asked = runs.reduce((n, run) => n + run.asks.length, 0);
  const remaining = Math.max(0, due.length - asked);
  const then = op ? null : afterRound(today.input, asked, today.day)[0];
  // Back to the course page with the chapter the round came from open, at its Memory block (CourseMap).
  const chapterHref = op && line ? `/openings/${op.id}?at=${mapAtParam(line, line.plies.length - 1)}&open=1` : null;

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
              next: then ? { label: then.kind === 'round' ? then.title : `Next: ${then.where}`, href: then.href, isRound: then.kind === 'round' } : null,
              another: Math.min(roundSize, remaining),
            }
      }
      caughtUp={line ? 'Nothing else in this chapter is due.' : undefined}
      title={line ? `Recall · Chapter ${index + 1}: ${line.name}` : op ? `Recall · ${op.name}` : 'Recall'}
      closeHref={chapterHref ?? '/recall'}
      againHref={here}
      sound={settings.sound}
      coordinates={settings.coordinates}
    />
  );
}
