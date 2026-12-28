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
  /** "Part 2 of 3", or null when the checkpoint is one sitting. */
  partLabel: string | null;
  /** The chapters this sitting asks something of, by number and name. */
  chapters: { number: number; name: string }[];
  minutes: number;
  /** The unit's part to take once this one has passed: when, and the button that takes it now. */
  nextPart: { number: number; note: string; action: { href: string; label: string } | null } | null;
  side: Turn;
  /** Some of the part's lessons weren't done as it opened: passing a line counts its lesson. */
  canTestOut: boolean;
  items: CheckpointItem[];
  /** The board before the first item: the opening every chapter shares, so it gives nothing away. */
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
  // Each save revalidates the page, which then lists fewer items and may count lessons a test-out
  // just passed as done: keep the run, and what it could test out of, as this one started.
  const [items] = useState(props.items);
  const [canTestOut] = useState(props.canTestOut);
  const [hasBegun, setBegun] = useState(false);
  const [at, setAt] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [status, setStatus] = useState<Ending['status']>(items.length ? 'saving' : 'saved');
  const moment = useMoment(props.openingId);
  const { skip } = moment;
  useEffect(() => {
    if (!items.length) skip();
  }, [items.length, skip]);

  if (at >= items.length) return <Result {...props} canTestOut={canTestOut} items={items} results={results} status={status} moment={moment.state} />;
  if (!hasBegun) return <Intro {...props} items={items} onStart={() => setBegun(true)} />;

  const item = items[at];
  const last = at === items.length - 1;
  const handoff = (passed: boolean): Handoff => ({
    title: passed ? (item.kind === 'line' ? 'Test passed' : 'Quiz passed') : 'Not this time',
    text: !passed ? `Chapter ${item.chapter} needs another look.` : `Chapter ${item.chapter}. ${last ? 'Your results are next.' : 'The next one starts in a moment.'}`,
    label: last ? 'See how it went' : 'Next',
    isLight: true,
    isAutoAdvance: passed,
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
    part: `${props.partLabel ?? props.title} · ${at + 1}\u00a0of\u00a0${items.length}`,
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

/** Before the first item: what this sitting asks and how long it takes, and one button to start. */
function Intro({ course, title, partLabel, chapters, minutes, items, side, start, closeHref, coordinates, onStart }: Props & { onStart: () => void }) {
  const { orientation, flip } = useFlip(side);
  const review = useMoveReview([start]);
  usePrimaryKey(onStart);
  const lines = items.filter((it) => it.kind === 'line').length;
  const quizzes = items.length - lines;
  const asked = [lines ? count(lines, 'line from memory', 'lines from memory') : '', quizzes ? count(quizzes, 'short quiz', 'short quizzes') : ''].filter(Boolean);
  const rule = lines && quizzes ? 'A line needs no slips; a quiz allows one.' : lines ? 'A line needs no slips.' : 'A quiz allows one slip.';
  const about = `About\u00a0${minutes}\u00a0min`;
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
          <span className="cp-intro__eyebrow">{partLabel ? `${course} · ${title}` : course}</span>
          <h2 id="cp-intro-title" className="cp-intro__title">
            {partLabel ?? title}
          </h2>
          <ul className="cp-intro__chapters" aria-label="Chapters">
            {chapters.map((ch) => (
              <li key={ch.number}>
                <b>{ch.number}</b> {ch.name}
              </li>
            ))}
          </ul>
          <p className="cp-intro__asks">
            {asked.join(' and ')}
            {asked.length > 1 ? ', mixed' : ''}. {about}.
          </p>
          <p className="cp-intro__rule">{rule}</p>
        </section>
      }
      footer={
        <>
          <div className="foot__text">
            <strong>{partLabel ?? title}</strong>
            <span>{about}</span>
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
  partLabel,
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
  const [msgs] = useState(() => [make({ kind: 'done', title, text: `${partLabel ?? 'Checkpoint'} over.` })]);

  const passedLine = new Set(items.filter((it, i) => it.kind === 'line' && results[i]).map((it) => it.slug));
  const missed = items.filter((_, i) => !results[i]).filter((it, i, all) => all.findIndex((o) => o.slug === it.slug) === i);
  const fix = (it: About) => (passedLine.has(it.slug) ? it.afterLine : it.retry);
  const back: EndAction = { label: 'Back to course', href: closeHref };
  const passedCount = results.filter(Boolean).length;
  const testedOut = partLabel
    ? `${chapters.length === 1 ? 'Its chapter counts' : 'Its chapters count'} as learned, and their moves are in your Recall deck.`
    : 'Every chapter in this unit counts as learned, and its moves are in your Recall deck.';
  const ending: Ending = {
    eyebrow: title,
    title: missed.length
      ? missed.length === 1
        ? `Chapter ${missed[0].chapter} needs another look`
        : `${missed.length} chapters need another look`
      : nextPart && partLabel
        ? `${partLabel} passed`
        : `${title} passed`,
    note: missed.length
      ? `${passedCount} of ${items.length} passed this time, and they stay passed. ${partLabel ?? 'The checkpoint'} asks only what is left next time.`
      : [canTestOut ? testedOut : nextPart ? null : 'Every line and position in this unit, from memory.', nextPart?.note].filter(Boolean).join(' '),
    status,
    stats: items.length ? [{ value: `${passedCount}/${items.length}`, label: 'passed' }] : [],
    cheer: missed.length ? 'mixed' : 'good',
    moment,
    // The checkpoint says what it finished itself; a chapter finished along the way isn't news here.
    ignore: ['chapter'],
    isMiss: missed.length > 0,
    facts: missed.length ? [] : [{ kind: 'checkpoint', title, part: partLabel }],
    primary: missed.length ? fix(missed[0]) : { href: next.href, label: next.label, reload: next.reload },
    secondary: missed.length ? back : (nextPart?.action ?? next.also ?? back),
    detail:
      items.length > 1 ? (
        <MomentList title={partLabel ?? 'The checkpoint'}>
          {items.map((it, i) => (
            <li key={`${it.kind}-${it.slug}`} className={results[i] ? undefined : 'moment__miss'}>
              <b>{it.kind === 'line' ? 'Test' : 'Quiz'}</b>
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
