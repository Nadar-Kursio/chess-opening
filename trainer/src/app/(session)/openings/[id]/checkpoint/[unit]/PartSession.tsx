import CheckpointSession, { type CheckpointItem } from '@/components/session/CheckpointSession';
import { STEP_INFO, STEP_KINDS, courseStart, lineSide, positionKey, quizFor, sharedStart, turnOf, type Chapter } from '@/lib/course';
import { lineCards } from '@/lib/recall';
import { onward } from '@/lib/daily';
import { getProgress, getSettings, learnerDays } from '@/lib/progress';
import { lineHelp, shuffled } from '@/lib/steps';
import { partMinutes, shortName } from '@/lib/today';
import {
  CHECKPOINT_QUIZ,
  assumeSaved,
  chapterHref,
  checkpointAsks,
  checkpointHref,
  lessonDone,
  nextPartWords,
  partLabel,
  pathNext,
  unitCheckpointName,
  walkPath,
  type CheckpointPart,
} from '@/lib/units';
import type { FoundUnit } from './resolve';

/** A checkpoint part's session: what it still asks, and where its end screen goes. */
export default async function PartSession({ userId, part, op, chs, path, unit }: FoundUnit & { userId: string; part: CheckpointPart }) {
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

  // Where the end screen goes once every item has passed: the day, the path as it will be then beside it, and the unit's next part as it will stand.
  const passed = assumeSaved(byLine, part.chapters.map((ch) => ch.slug), STEP_KINDS, new Date().toISOString());
  const after = walkPath(id, path, passed, days).units.find((w) => w.unit.key === unit.key)!.current;
  const words = nextPartWords(after);

  const first = op.lines[part.chapters[0].index];
  return (
    <CheckpointSession
      openingId={id}
      course={shortName(op.name)}
      title={unitCheckpointName(unit)}
      partLabel={partLabel(part)}
      chapters={part.chapters.filter((ch) => asks.lines.includes(ch) || asks.quizzes.includes(ch)).map((ch) => ({ number: ch.number, name: ch.name }))}
      minutes={partMinutes(part, byLine)}
      nextPart={
        after && words ? { number: after.part.number, note: words.note, action: words.label ? { href: checkpointHref(id, after.part), label: words.label } : null } : null
      }
      side={turnOf(lineSide(op, first))}
      canTestOut={!part.chapters.every((ch) => lessonDone(byLine.get(ch.slug)))}
      items={shuffled(items)}
      start={courseStart(op)}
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
