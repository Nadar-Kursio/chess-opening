import { notFound } from 'next/navigation';
import LineSession, { type Alternative } from '@/components/session/LineSession';
import QuizSession from '@/components/session/QuizSession';
import { getOpening, hasOpening } from '@/lib/content';
import { STEP_INFO, STEP_KINDS, alternativesAt, lineBySlug, lineSide, otherChapterMoves, quizFor, sharedStart, sidelineLine, toMove, turnOf, type ChapterMove, type StepKind } from '@/lib/course';
import { narrationFor } from '@/lib/narration';
import { getProgress, getSettings, learnedIn } from '@/lib/progress';
import { requirePageUser } from '@/lib/session';
import { nextAfter, shuffled } from '@/lib/steps';

export const dynamic = 'force-dynamic';

type Params = PageProps<'/openings/[id]/[line]/[step]'>;

function resolve(id: string, slug: string, step: string) {
  if (!hasOpening(id) || !STEP_KINDS.includes(step as StepKind)) return null;
  const op = getOpening(id);
  const line = lineBySlug(op, slug);
  if (!line || (sidelineLine(op, slug) && step !== 'learn' && step !== 'drill')) return null;
  return { op, line, step: step as StepKind };
}

export async function generateMetadata({ params }: Params) {
  const { id, line, step } = await params;
  const found = resolve(id, line, step);
  return { title: found ? `${STEP_INFO[found.step].label} · ${found.line.name}` : 'Session' };
}

export default async function StepPage({ params, searchParams }: Params) {
  const [{ id, line: slug, step }, { ply }] = await Promise.all([params, searchParams]);
  const found = resolve(id, slug, step);
  if (!found) notFound();
  const user = await requirePageUser(`/openings/${id}/${slug}/${step}`);
  const at = Number(ply);
  const wantsPly = typeof ply === 'string' && Number.isInteger(at) && at > (found.line.start ?? 0) && at < found.line.plies.length - 1;
  const [settings, progress] = await Promise.all([getSettings(user.id), wantsPly && found.step === 'learn' ? getProgress(user.id, id) : null]);
  const { op, line } = found;
  const side = turnOf(lineSide(op, line));
  const title = `${STEP_INFO[found.step].label} · ${line.name}`;
  const common = {
    openingId: id,
    title,
    side,
    closeHref: sidelineLine(op, slug) ? `/openings/${id}#sidelines` : `/openings/${id}`,
    engineView: !!op.engineView,
    next: nextAfter(op, slug, found.step),
    sound: settings.sound,
    coordinates: settings.coordinates,
  };

  if (found.step === 'quiz') {
    return <QuizSession {...common} mode="quiz" lineSlug={slug} questions={shuffled(quizFor(op, line))} />;
  }

  const alternatives: Record<number, Alternative[]> = {};
  const repertoire: Record<number, ChapterMove[]> = {};
  line.plies.forEach((p, i) => {
    if (toMove(p) !== side) return;
    const others = otherChapterMoves(op, line, i);
    if (others.length) repertoire[i] = others;
    const alts = alternativesAt(op, line, i)
      .filter((b) => b.plies[0].from && b.plies[0].to)
      .map((b) => ({ san: b.plies[0].num, from: b.plies[0].from!, to: b.plies[0].to!, sev: b.sev, why: b.why, name: b.name }));
    if (alts.length) alternatives[i] = alts;
  });

  // Learn only in a chapter already learned: finishing Learn puts every move of the chapter into
  // Recall, so an unlearned chapter starts at the top.
  const startAt = wantsPly && (found.step === 'drill' || (progress && learnedIn(progress)(id, slug))) ? at : null;
  const clips = found.step === 'learn' ? narrationFor(id, line, lineSide(op, line), settings.voice) : {};
  return (
    <LineSession
      {...common}
      mode={found.step}
      line={line}
      alternatives={alternatives}
      repertoire={repertoire}
      startAt={startAt}
      shared={found.step === 'learn' || sidelineLine(op, slug) ? null : sharedStart(op, line)}
      narration={Object.keys(clips).length ? { clips, on: settings.narration, rate: settings.speech_rate } : null}
    />
  );
}
