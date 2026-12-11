'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Alternative, ChapterMove, Question } from '@/lib/course';
import type { SaveState } from '@/lib/outbox';
import type { SoundSet } from '@/lib/sound';
import type { Line, Ply, Turn } from '@/lib/types';
import { Coach, SessionFrame, useMessages, type Handoff } from './Frame';
import LineSession from './LineSession';
import { MomentList, useMoment, type EndAction, type Ending, type Onward } from './Moment';
import QuizSession from './QuizSession';
import { SessionBoard, useMoveReview } from './SessionBoard';
import { useFlip } from './useFlip';

/* A unit's checkpoint: each chapter's line from memory (a Test) and its quiz positions, shuffled,
   one after another without an end screen between. Every item is the existing session saving its
   own result per chapter, so the progress columns, crowns and Recall see a Test and a Quiz. Only
   what hasn't passed yet is asked, so a miss or quitting halfway keeps everything that passed. */

interface About {
  chapter: number;
  slug: string;
  name: string;
  side: Turn;
  /** Where a miss sends the chapter: its Drill once its Learn is done, else its Learn. */
  retry: { href: string; label: string };
  /** Where a miss sends it once its line passed in this checkpoint, which counts its Learn. */
  afterLine: { href: string; label: string };
}

export type CheckpointItem = About &
  (
    | {
        kind: 'line';
        line: Line;
        alternatives: Record<number, Alternative[]>;
        repertoire: Record<number, ChapterMove[]>;
        shared: { plies: number; chapter: string } | null;
      }
    | { kind: 'quiz'; questions: Question[] }
  );

interface Props {
  openingId: string;
  title: string;
  side: Turn;
  /** Some of the unit's lessons aren't done: passing a line counts its lesson. */
  canTestOut: boolean;
  items: CheckpointItem[];
  /** The board behind the result. */
  rest: Ply;
  closeHref: string;
  next: Onward;
  sound: SoundSet;
  coordinates: boolean;
  engineView: boolean;
}

export default function CheckpointSession(props: Props) {
  // Each save revalidates the page, which then lists fewer items: keep the run this one started with.
  const [items] = useState(props.items);
  const [at, setAt] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [status, setStatus] = useState<Ending['status']>(items.length ? 'saving' : 'saved');
  const moment = useMoment(props.openingId);
  const { skip } = moment;
  useEffect(() => {
    if (!items.length) skip();
  }, [items.length, skip]);

  if (at >= items.length) return <Result {...props} items={items} results={results} status={status} moment={moment.state} />;

  const item = items[at];
  const last = at === items.length - 1;
  const handoff = (passed: boolean): Handoff => ({
    title: passed ? (item.kind === 'line' ? 'Line passed' : 'Quiz passed') : 'Not this time',
    text: !passed
      ? `Chapter ${item.chapter} needs another look.`
      : item.kind === 'line'
        ? `Chapter ${item.chapter}: every move from memory.`
        : `Chapter ${item.chapter}: the positions where they leave the book.`,
    label: last ? 'See how it went' : 'Next',
    onGo: () => {
      setResults((r) => [...r, passed]);
      setAt(at + 1);
    },
  });
  const onSaved = last
    ? (state: SaveState<{ passed: boolean }>) => {
        setStatus(state.status);
        if (state.status === 'saved') moment.settle();
        else moment.skip();
      }
    : undefined;
  const common = {
    openingId: props.openingId,
    title: props.title,
    part: `${props.title} · ${at + 1} of ${items.length}`,
    side: item.side,
    closeHref: props.closeHref,
    next: null,
    sound: props.sound,
    coordinates: props.coordinates,
    engineView: props.engineView,
    handoff,
    onSaved,
  };
  return item.kind === 'line' ? (
    <LineSession
      key={at}
      {...common}
      mode="recall"
      line={item.line}
      alternatives={item.alternatives}
      repertoire={item.repertoire}
      shared={item.shared}
      narration={null}
    />
  ) : (
    <QuizSession key={at} {...common} mode="quiz" lineSlug={item.slug} questions={item.questions} />
  );
}

function Result({
  title,
  side,
  canTestOut,
  items,
  results,
  status,
  moment,
  rest,
  closeHref,
  next,
  coordinates,
}: Props & { results: boolean[]; status: Ending['status']; moment: Ending['moment'] }) {
  const { orientation, flip } = useFlip(side);
  const review = useMoveReview([rest]);
  const make = useMessages();
  const [msgs] = useState(() => [make({ kind: 'done', title, text: 'Checkpoint over.' })]);

  const passedLine = new Set(items.filter((it, i) => it.kind === 'line' && results[i]).map((it) => it.slug));
  const missed = items.filter((_, i) => !results[i]).filter((it, i, all) => all.findIndex((o) => o.slug === it.slug) === i);
  const fix = (it: About) => (passedLine.has(it.slug) ? it.afterLine : it.retry);
  const back: EndAction = { label: 'Back to course', href: closeHref };
  const passedCount = results.filter(Boolean).length;
  const ending: Ending = {
    eyebrow: title,
    title: !missed.length
      ? 'Checkpoint passed'
      : missed.length === 1
        ? `Chapter ${missed[0].chapter} needs another look`
        : `${missed.length} chapters need another look`,
    note: !missed.length
      ? canTestOut
        ? 'Every chapter in this unit counts as learned, and its moves are in your Recall deck.'
        : 'Every line and position in this unit, from memory.'
      : `${passedCount} of ${items.length} passed, and they stay passed. The checkpoint asks only what is left next time.`,
    status,
    stats: items.length ? [{ value: `${passedCount}/${items.length}`, label: 'passed' }] : [],
    cheer: missed.length ? 'mixed' : 'good',
    moment,
    // The checkpoint says what it finished itself; a chapter finished along the way isn't news here.
    ignore: ['chapter'],
    isMiss: missed.length > 0,
    primary: missed.length ? fix(missed[0]) : { href: next.href, label: next.label, reload: next.reload },
    secondary: missed.length ? back : (next.also ?? back),
    detail:
      missed.length > 1 ? (
        <MomentList title="Needs another look">
          {missed.map((it) => (
            <li key={it.slug}>
              <Link href={fix(it).href}>
                Chapter {it.chapter}: {it.name}
              </Link>
            </li>
          ))}
        </MomentList>
      ) : null,
  };
  return (
    <SessionFrame
      onFlip={flip}
      closeHref={closeHref}
      title={title}
      progress={1}
      tone="done"
      end={ending}
      board={<SessionBoard review={review} orientation={orientation} movable={null} onMove={() => {}} coordinates={coordinates} />}
      side={<Coach msgs={msgs} />}
      footer={null}
    />
  );
}
