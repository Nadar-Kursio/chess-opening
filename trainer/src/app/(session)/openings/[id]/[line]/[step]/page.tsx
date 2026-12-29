import { notFound } from 'next/navigation';
import LineSession from '@/components/session/LineSession';
import QuizSession from '@/components/session/QuizSession';
import { getOpening, hasOpening } from '@/lib/content';
import { STEP_INFO, STEP_KINDS, chapters, lineBySlug, lineSide, positionKey, quizFor, sharedStart, sidelineHref, sidelineName, sidelineOf, turnOf, type StepKind } from '@/lib/course';
import { lineCards } from '@/lib/recall';
import { narrationFor } from '@/lib/narration';
import { getProgress, getSettings, learnedIn, learnerDays } from '@/lib/progress';
import { requirePageUser } from '@/lib/session';
import { onward } from '@/lib/daily';
import { lineHelp, shuffled } from '@/lib/steps';
import { checkpointFrom, checkpointHref, coursePath, nextAfter } from '@/lib/units';

export const dynamic = 'force-dynamic';

type Params = PageProps<'/openings/[id]/[line]/[step]'>;

function resolve(id: string, slug: string, step: string) {
  if (!hasOpening(id) || !STEP_KINDS.includes(step as StepKind)) return null;
  const op = getOpening(id);
  const line = lineBySlug(op, slug);
  const sideline = sidelineOf(op, slug);
  if (!line || (sideline && step !== 'learn' && step !== 'drill')) return null;
  return { op, line, step: step as StepKind, name: sideline ? sidelineName(op, sideline) : line.name, isSideline: !!sideline };
}

export async function generateMetadata({ params }: Params) {
  const { id, line, step } = await params;
  const found = resolve(id, line, step);
  return { title: found ? `${STEP_INFO[found.step].label} · ${found.name}` : 'Session' };
}

export default async function StepPage({ params, searchParams }: Params) {
  const [{ id, line: slug, step }, { ply, checkpoint }] = await Promise.all([params, searchParams]);
  const found = resolve(id, slug, step);
  if (!found) notFound();
  const user = await requirePageUser(`/openings/${id}/${slug}/${step}`);
  const at = Number(ply);
  const wantsPly = typeof ply === 'string' && Number.isInteger(at) && at > (found.line.start ?? 0) && at < found.line.plies.length - 1;
  const [settings, progress, days] = await Promise.all([getSettings(user.id), getProgress(user.id, id), learnerDays()]);
  const { op, line, name, isSideline } = found;
  const byLine = progress.get(id) ?? new Map();
  const side = turnOf(lineSide(op, line));
  const title = `${STEP_INFO[found.step].label} · ${name}`;
  const chs = chapters(op);
  // A chapter sent back from a checkpoint returns there once its Drill is done.
  const from = isSideline ? null : checkpointFrom(coursePath(op.progression.stages, chs), checkpoint);
  const back = from ? { href: checkpointHref(id, from), label: 'Back to the checkpoint' } : null;
  const questions = found.step === 'quiz' ? shuffled(quizFor(op, line)) : [];
  // A chapter's Drill finishes its lesson, the day's or another: it hands on to the day, the path
  // beside it. A Quiz goes on along the path, and to the day only when the course has nothing more today.
  const wayOn = async (kind: StepKind) => {
    const path = nextAfter(op, chs, slug, kind, byLine, days);
    if (isSideline || kind === 'learn' || kind === 'recall') return path;
    if (kind === 'drill') return onward(user.id, path, lineCards(op, slug), { courseId: id, kind: 'lesson', key: slug });
    return path ?? onward(user.id, null, questions.map((q) => positionKey(q.position)), null);
  };
  const common = {
    openingId: id,
    title,
    side,
    closeHref: isSideline ? sidelineHref(id, slug) : `/openings/${id}`,
    engineView: !!op.engineView,
    next: back && found.step !== 'learn' ? back : await wayOn(found.step),
    sound: settings.sound,
    coordinates: settings.coordinates,
  };

  if (found.step === 'quiz') {
    return <QuizSession {...common} mode="quiz" lineSlug={slug} questions={questions} />;
  }

  const { alternatives, repertoire } = lineHelp(op, line);
  // Learn only in a chapter already learned: finishing Learn puts every move of the chapter into
  // Recall, so an unlearned chapter starts at the top.
  const startAt = wantsPly && (found.step === 'drill' || learnedIn(progress)(id, slug)) ? at : null;
  const clips = found.step === 'learn' ? narrationFor(id, line, lineSide(op, line), settings.voice) : {};
  const shared = isSideline ? null : sharedStart(op, line);
  // A whole Learn hands straight on to the lesson's Drill, on the same page.
  const drill =
    found.step === 'learn' && startAt === null
      ? { title: `${STEP_INFO.drill.label} · ${name}`, next: back ?? (await wayOn('drill')), shared }
      : undefined;
  return (
    <LineSession
      {...common}
      mode={found.step}
      line={isSideline ? { ...line, name } : line}
      alternatives={alternatives}
      repertoire={repertoire}
      startAt={startAt}
      shared={found.step === 'learn' ? null : shared}
      narration={Object.keys(clips).length ? { clips, on: settings.narration, rate: settings.speech_rate } : null}
      drill={drill}
      chapter={isSideline ? null : chs[op.lines.indexOf(line)].number}
      isLearned={learnedIn(progress)(id, slug)}
    />
  );
}
