import { notFound } from 'next/navigation';
import CheckpointSession, { type CheckpointItem } from '@/components/session/CheckpointSession';
import { getOpening, hasOpening } from '@/lib/content';
import { STEP_INFO, STEP_KINDS, chapters, lineSide, positionKey, quizFor, sharedStart, turnOf, type Chapter } from '@/lib/course';
import { lineCards } from '@/lib/recall';
import { onward } from '@/lib/daily';
import { getProgress, getSettings, learnerDays } from '@/lib/progress';
import { requirePageUser } from '@/lib/session';
import { lineHelp, shuffled } from '@/lib/steps';
import { CHECKPOINT_QUIZ, assumeSaved, chapterHref, checkpointAsks, coursePath, lessonDone, pathNext, unitByKey, unitName } from '@/lib/units';

export const dynamic = 'force-dynamic';

type Params = PageProps<'/openings/[id]/checkpoint/[unit]'>;

function resolve(id: string, key: string) {
  if (!hasOpening(id)) return null;
  const op = getOpening(id);
  const chs = chapters(op);
  const unit = unitByKey(coursePath(op.progression.stages, chs), key);
  return unit ? { op, chs, unit } : null;
}

export async function generateMetadata({ params }: Params) {
  const { id, unit } = await params;
  const found = resolve(id, unit);
  return { title: found ? `${unitName(found.unit)} checkpoint · ${found.op.name}` : 'Checkpoint' };
}

export default async function CheckpointPage({ params }: Params) {
  const { id, unit: key } = await params;
  const found = resolve(id, key);
  if (!found) notFound();
  const user = await requirePageUser(`/openings/${id}/checkpoint/${key}`);
  const { op, chs, unit } = found;
  const [settings, progress, days] = await Promise.all([getSettings(user.id), getProgress(user.id, id), learnerDays()]);
  const byLine = progress.get(id) ?? new Map();

  const asks = checkpointAsks(unit, byLine);
  const about = (ch: Chapter) => {
    const fix = (kind: 'learn' | 'drill') => ({ href: chapterHref(id, ch.slug, kind, unit), label: `${STEP_INFO[kind].label} chapter ${ch.number}` });
    return {
      chapter: ch.number,
      slug: ch.slug,
      name: ch.name,
      side: turnOf(ch.side),
      retry: fix(byLine.get(ch.slug)?.learned_at ? 'drill' : 'learn'),
      afterLine: fix('drill'),
    };
  };
  const items: CheckpointItem[] = [
    ...asks.lines.map((ch) => {
      const line = op.lines[ch.index];
      return { ...about(ch), kind: 'line' as const, line, ...lineHelp(op, line), shared: sharedStart(op, line) };
    }),
    ...asks.quizzes.map((ch) => ({ ...about(ch), kind: 'quiz' as const, questions: shuffled(quizFor(op, op.lines[ch.index], CHECKPOINT_QUIZ)) })),
  ];

  // Where the gold button goes once every item has passed: the day, with the path as it will be then beside it.
  const passed = assumeSaved(byLine, unit.chapters.map((ch) => ch.slug), STEP_KINDS, new Date().toISOString());

  const first = op.lines[unit.chapters[0].index];
  return (
    <CheckpointSession
      openingId={id}
      title={`${unitName(unit)} checkpoint`}
      side={turnOf(lineSide(op, first))}
      canTestOut={!unit.chapters.every((ch) => lessonDone(byLine.get(ch.slug)))}
      items={shuffled(items)}
      rest={first.plies.at(-1)!}
      closeHref={`/openings/${id}`}
      next={await onward(
        user.id,
        pathNext(op, chs, passed, days),
        items.flatMap((it) => (it.kind === 'line' ? lineCards(op, it.slug) : it.questions.map((q) => positionKey(q.position)))),
        { courseId: id, kind: 'checkpoint', key: unit.key },
      )}
      sound={settings.sound}
      coordinates={settings.coordinates}
      engineView={!!op.engineView}
    />
  );
}
