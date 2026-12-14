import CheckpointSession, { type CheckpointItem } from '@/components/session/CheckpointSession';
import { getOpening, hasOpening } from '@/lib/content';
import { STEP_INFO, STEP_KINDS, chapters, lineSide, positionKey, quizFor, sharedStart, turnOf, type Chapter } from '@/lib/course';
import { lineCards } from '@/lib/recall';
import { onward } from '@/lib/daily';
import { getProgress, getSettings, learnerDays } from '@/lib/progress';
import { lineHelp, shuffled } from '@/lib/steps';
import { checkpointMinutes, shortName } from '@/lib/today';
import {
  CHECKPOINT_QUIZ,
  assumeSaved,
  chapterHref,
  checkpointAsks,
  checkpointHref,
  coursePath,
  isPartPassed,
  lessonDone,
  pathNext,
  unitByKey,
  unitName,
  type CheckpointPart,
} from '@/lib/units';

/** A course's unit by its key, as a checkpoint address names it. */
export function findUnit(id: string, key: string) {
  if (!hasOpening(id)) return null;
  const op = getOpening(id);
  const chs = chapters(op);
  const unit = unitByKey(coursePath(op.progression.stages, chs), key);
  return unit ? { op, chs, unit } : null;
}

/** A checkpoint part's session: what it still asks, and where its end screen goes. */
export default async function PartSession({ userId, part, ...found }: NonNullable<ReturnType<typeof findUnit>> & { userId: string; part: CheckpointPart }) {
  const { op, chs, unit } = found;
  const id = op.id;
  const [settings, progress, days] = await Promise.all([getSettings(userId), getProgress(userId, id), learnerDays()]);
  const byLine = progress.get(id) ?? new Map();

  const asks = checkpointAsks(part, byLine);
  const about = (ch: Chapter) => {
    const fix = (kind: 'learn' | 'drill') => ({ href: chapterHref(id, ch.slug, kind, part), label: `${STEP_INFO[kind].label} chapter ${ch.number}` });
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
  const passed = assumeSaved(byLine, part.chapters.map((ch) => ch.slug), STEP_KINDS, new Date().toISOString());
  const nextPart = unit.parts.find((p) => !isPartPassed(p, passed));

  const first = op.lines[part.chapters[0].index];
  return (
    <CheckpointSession
      openingId={id}
      course={shortName(op.name)}
      title={`${unitName(unit)} checkpoint`}
      part={part.of > 1 ? { number: part.number, of: part.of } : null}
      chapters={part.chapters.map((ch) => ({ number: ch.number, name: ch.name }))}
      minutes={checkpointMinutes(asks)}
      nextPart={nextPart ? { number: nextPart.number, href: checkpointHref(id, nextPart) } : null}
      side={turnOf(lineSide(op, first))}
      canTestOut={!part.chapters.every((ch) => lessonDone(byLine.get(ch.slug)))}
      items={shuffled(items)}
      start={first.plies[first.start ?? 0]}
      rest={first.plies.at(-1)!}
      closeHref={`/openings/${id}`}
      next={await onward(
        userId,
        pathNext(op, chs, passed, days),
        items.flatMap((it) => (it.kind === 'line' ? lineCards(op, it.slug) : it.questions.map((q) => positionKey(q.position)))),
        { courseId: id, kind: 'checkpoint', key: part.key },
      )}
      sound={settings.sound}
      coordinates={settings.coordinates}
      engineView={!!op.engineView}
    />
  );
}
