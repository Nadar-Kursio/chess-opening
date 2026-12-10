import { notFound } from 'next/navigation';
import CheckpointSession, { type CheckpointItem } from '@/components/session/CheckpointSession';
import { getOpening, hasOpening } from '@/lib/content';
import { chapters, lineSide, quizFor, sharedStart, turnOf } from '@/lib/course';
import { getProgress, getSettings, learnerDays } from '@/lib/progress';
import { requirePageUser } from '@/lib/session';
import { lineHelp, noProgress, pathNext, shuffled } from '@/lib/steps';
import { coursePath, lessonDone, unitByKey, unitName } from '@/lib/units';

export const dynamic = 'force-dynamic';

type Params = PageProps<'/openings/[id]/checkpoint/[unit]'>;

// Five a chapter keeps the quiz's pass mark (80%) at one slip, and a checkpoint short enough to finish.
const QUIZ_SIZE = 5;

function resolve(id: string, key: string) {
  if (!hasOpening(id)) return null;
  const op = getOpening(id);
  const unit = unitByKey(coursePath(op.progression.stages, chapters(op)), key);
  return unit ? { op, unit } : null;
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
  const { op, unit } = found;
  const [settings, progress, days] = await Promise.all([getSettings(user.id), getProgress(user.id, id), learnerDays()]);
  const byLine = progress.get(id) ?? new Map();

  const items: CheckpointItem[] = [];
  for (const ch of unit.chapters) {
    const row = byLine.get(ch.slug);
    const line = op.lines[ch.index];
    const about = { chapter: ch.index + 1, slug: ch.slug, name: ch.name, side: turnOf(lineSide(op, line)), learnt: !!row?.learned_at };
    if (!row?.recalled_at) items.push({ ...about, kind: 'line', line, ...lineHelp(op, line), shared: sharedStart(op, line) });
    if (!row?.quizzed_at) items.push({ ...about, kind: 'quiz', questions: shuffled(quizFor(op, line, QUIZ_SIZE)) });
  }

  // Where the gold button goes once every item has passed: the path as it will be then.
  const now = new Date().toISOString();
  const passed = new Map(byLine);
  for (const ch of unit.chapters) {
    const row = byLine.get(ch.slug) ?? noProgress(ch.slug);
    passed.set(ch.slug, {
      ...row,
      learned_at: row.learned_at ?? now,
      drilled_at: row.drilled_at ?? now,
      recalled_at: row.recalled_at ?? now,
      quizzed_at: row.quizzed_at ?? now,
    });
  }

  const first = op.lines[unit.chapters[0].index];
  return (
    <CheckpointSession
      openingId={id}
      unitKey={unit.key}
      title={`${unitName(unit)} checkpoint`}
      side={turnOf(lineSide(op, first))}
      testOut={!unit.chapters.every((ch) => lessonDone(byLine.get(ch.slug)))}
      items={shuffled(items)}
      rest={first.plies.at(-1)!}
      closeHref={`/openings/${id}`}
      next={pathNext(op, passed, days)}
      sound={settings.sound}
      coordinates={settings.coordinates}
      engineView={!!op.engineView}
    />
  );
}
