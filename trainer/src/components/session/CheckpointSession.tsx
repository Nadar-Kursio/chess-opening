'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Check } from '@/components/ui/icons';
import type { Alternative, ChapterMove, Question } from '@/lib/course';
import type { SaveState } from '@/lib/outbox';
import type { SoundSet } from '@/lib/sound';
import type { Line, Ply, Turn } from '@/lib/types';
import { Coach, SessionFrame, useMessages, usePrimaryKey, type Handoff } from './Frame';
import LineSession from './LineSession';
import { MomentList, useMoment, type EndAction, type Ending, type Onward } from './Moment';
import QuizSession from './QuizSession';
import { SessionBoard, useMoveReview } from './SessionBoard';
import { useFlip } from './useFlip';
import '@/app/checkpoint.css';

/* A part of a unit's checkpoint (the whole of it, when it is one part): each chapter's line from
   memory (a Test) and its quiz positions, shuffled, one after another with a short result between.
   Every item is the existing session saving its own result per chapter, so the progress columns,
   crowns and Recall see a Test and a Quiz. Only what hasn't passed yet is asked, so a miss or
   quitting halfway keeps everything that passed. */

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
  /** The course, as a sentence names it. */
  course: string;
  /** The unit's checkpoint: "Foundation checkpoint". */
  title: string;
  /** Where this part sits, when the checkpoint comes in parts. */
  part: { number: number; of: number } | null;
  /** The chapters this part asks, by number and name. */
  chapters: { number: number; name: string }[];
  minutes: number;
  /** The unit's next part still to pass once this one has: where "Continue to part 3 now" goes. */
  nextPart: { number: number; href: string } | null;
  side: Turn;
  /** Some of the part's lessons aren't done: passing a line counts its lesson. */
  canTestOut: boolean;
  items: CheckpointItem[];
  /** The board before the first item: where the part's first line starts, so it gives nothing away. */
  start: Ply;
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
  const [isStarted, setStarted] = useState(false);
  const [at, setAt] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [status, setStatus] = useState<Ending['status']>(items.length ? 'saving' : 'saved');
  const moment = useMoment(props.openingId);
  const { skip } = moment;
  useEffect(() => {
    if (!items.length) skip();
  }, [items.length, skip]);

  if (at >= items.length) return <Result {...props} items={items} results={results} status={status} moment={moment.state} />;
  if (!isStarted) return <Intro {...props} items={items} onStart={() => setStarted(true)} />;

  const item = items[at];
  const last = at === items.length - 1;
  const handoff = (passed: boolean): Handoff => ({
    title: passed ? (item.kind === 'line' ? 'Line passed' : 'Quiz passed') : 'Not this time',
    text: !passed ? `Chapter ${item.chapter} needs another look.` : `Chapter ${item.chapter}. ${last ? 'Your results are next.' : 'The next one starts in a moment.'}`,
    label: last ? 'See how it went' : 'Next',
    isLight: true,
    goesOn: passed,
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
    part: `${props.part ? `Part ${props.part.number} of ${props.part.of}` : props.title} · ${at + 1} of ${items.length}`,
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

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What the part asks, in one sentence: "2 lines from memory and 2 short quizzes, mixed." */
function asks(items: CheckpointItem[]) {
  const lines = items.filter((it) => it.kind === 'line').length;
  const quizzes = items.length - lines;
  const said = [lines ? count(lines, 'line from memory', 'lines from memory') : '', quizzes ? count(quizzes, 'short quiz', 'short quizzes') : ''].filter(Boolean);
  return `${said.join(' and ')}${said.length > 1 ? ', mixed' : ''}.`;
}

/** Before the first item: what this sitting asks and how long it takes, and one button to start. */
function Intro({ course, title, part, chapters, minutes, items, side, start, closeHref, coordinates, onStart }: Props & { onStart: () => void }) {
  const { orientation, flip } = useFlip(side);
  const review = useMoveReview([start]);
  const hasLines = items.some((it) => it.kind === 'line');
  const hasQuizzes = items.some((it) => it.kind === 'quiz');
  usePrimaryKey(onStart);
  return (
    <SessionFrame
      onFlip={flip}
      closeHref={closeHref}
      title={title}
      reading
      progress={0}
      tone="idle"
      board={<SessionBoard review={review} orientation={orientation} movable={null} onMove={() => {}} coordinates={coordinates} />}
      side={
        <section className="cp-intro" aria-labelledby="cp-intro-title">
          <span className="cp-intro__eyebrow">{part ? `${course} · ${title}` : course}</span>
          <h2 id="cp-intro-title" className="cp-intro__title">
            {part ? `Part ${part.number} of ${part.of}` : title}
          </h2>
          <ul className="cp-intro__chapters" aria-label="Chapters">
            {chapters.map((ch) => (
              <li key={ch.number}>
                <b>{ch.number}</b> {ch.name}
              </li>
            ))}
          </ul>
          <p className="cp-intro__asks">
            {asks(items)} About {minutes} min.
          </p>
          {hasLines || hasQuizzes ? (
            <p className="cp-intro__rule">
              {hasLines && hasQuizzes ? 'A line needs no slips; a quiz allows one.' : hasLines ? 'A line needs no slips.' : 'A quiz allows one slip.'}
            </p>
          ) : null}
        </section>
      }
      footer={
        <>
          <div className="foot__text">
            <strong>{part ? `Part ${part.number} of ${part.of}` : title}</strong>
            <span>About {minutes} min</span>
          </div>
          <button type="button" className="btn btn--primary" onClick={onStart}>
            Start
          </button>
        </>
      }
    />
  );
}

function Result({
  title,
  part,
  chapters,
  nextPart,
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
  const [msgs] = useState(() => [make({ kind: 'done', title, text: part ? `Part ${part.number} over.` : 'Checkpoint over.' })]);

  const passedLine = new Set(items.filter((it, i) => it.kind === 'line' && results[i]).map((it) => it.slug));
  const missed = items.filter((_, i) => !results[i]).filter((it, i, all) => all.findIndex((o) => o.slug === it.slug) === i);
  const fix = (it: About) => (passedLine.has(it.slug) ? it.afterLine : it.retry);
  const back: EndAction = { label: 'Back to course', href: closeHref };
  const passedCount = results.filter(Boolean).length;
  const sitting = part ? `Part ${part.number}` : 'The checkpoint';
  const testedOut = part
    ? `${chapters.length === 1 ? 'Its chapter counts' : 'Its chapters count'} as learned, and their moves are in your Recall deck.`
    : 'Every chapter in this unit counts as learned, and its moves are in your Recall deck.';
  const onward = nextPart
    ? `Part ${nextPart.number} is ${part && nextPart.number > part.number ? 'on tomorrow’s plan' : 'still to take'}.`
    : null;
  const ending: Ending = {
    eyebrow: title,
    title: missed.length
      ? missed.length === 1
        ? `Chapter ${missed[0].chapter} needs another look`
        : `${missed.length} chapters need another look`
      : nextPart && part
        ? `Part ${part.number} passed`
        : `${title} passed`,
    note: missed.length
      ? `${passedCount} of ${items.length} passed, and they stay passed. ${sitting} asks only what is left next time.`
      : [canTestOut ? testedOut : nextPart ? null : 'Every line and position in this unit, from memory.', onward]
          .filter(Boolean)
          .join(' '),
    status,
    stats: items.length ? [{ value: `${passedCount}/${items.length}`, label: 'passed' }] : [],
    cheer: missed.length ? 'mixed' : 'good',
    moment,
    // The checkpoint says what it finished itself; a chapter finished along the way isn't news here.
    ignore: ['chapter'],
    isMiss: missed.length > 0,
    primary: missed.length ? fix(missed[0]) : { href: next.href, label: next.label, reload: next.reload },
    secondary: missed.length ? back : nextPart ? { href: nextPart.href, label: `Continue to part ${nextPart.number} now` } : (next.also ?? back),
    detail:
      items.length > 1 ? (
        <MomentList title={part ? `Part ${part.number}` : 'The checkpoint'}>
          {items.map((it, i) => (
            <li key={`${it.kind}-${it.slug}`} className={results[i] ? undefined : 'moment__miss'}>
              <b>{it.kind === 'line' ? 'Line' : 'Quiz'}</b>
              <span>
                Chapter {it.chapter}: {it.name}
              </span>
              {results[i] ? (
                <em>
                  <Check size={14} /> Passed
                </em>
              ) : (
                <em>
                  <Link href={fix(it).href}>{fix(it).label}</Link>
                </em>
              )}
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
