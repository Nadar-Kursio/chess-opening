'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { BoardArrow, BoardFlash } from '@/components/Board';
import { positionKey, type Question } from '@/lib/course';
import { saveSession, type SaveState } from '@/lib/outbox';
import { play, type SoundSet } from '@/lib/sound';
import type { Severity, Turn } from '@/lib/types';
import { useFlip } from './useFlip';
import { GRADE_LABEL, gradeOf, verdictOf, verdictWords, type Grade } from '@/lib/engineView';
import { useCombo } from './Combo';
import { Coach, HandoffFoot, SessionFrame, useMessages, usePrimaryKey, type Handoff, type Msg, type Tone } from './Frame';
import { useMoment, type EndAction, type Ending, type Onward } from './Moment';
import { squareIndex } from './LineSession';
import { SessionBoard, useMoveReview } from './SessionBoard';

/* Questions one at a time: the board plays the opponent's move in, the learner answers. Used by a
   chapter's quiz, by "punish the blunder" and by the review of missed positions. Score is the
   share found first time; a quiz passes at 80%. */

interface Props {
  mode: 'quiz' | 'punish' | 'review';
  openingId: string;
  lineSlug: string | null;
  title: string;
  side: Turn;
  questions: (Question & { accept?: string[] })[];
  closeHref: string;
  next: Onward | null;
  sound: SoundSet;
  coordinates: boolean;
  engineView?: boolean;
  /** Part of a longer session: given whether the quiz passed, how it hands on. */
  handoff?: (passed: boolean) => Handoff;
  onSaved?: (state: SaveState<{ passed: boolean }>) => void;
  /** The longer session this quiz is part of, named on every screen size. */
  part?: string;
}

const SEV_LABEL: Record<Severity, string> = {
  playable: 'Playable',
  inaccuracy: 'Inaccuracy',
  blunder: 'Blunder: punish it',
};

export default function QuizSession(props: Props) {
  const [run, setRun] = useState(0);
  return <Run key={run} {...props} restart={() => setRun((r) => r + 1)} />;
}

function Run({
  mode,
  openingId,
  lineSlug,
  title,
  side,
  questions: shipped,
  closeHref,
  next,
  sound,
  coordinates,
  engineView = false,
  handoff,
  onSaved,
  part,
  restart,
}: Props & { restart: () => void }) {
  // Saving a result revalidates the page, and the server shuffles again: hold the order this run
  // started with, or the question under the learner's hand changes mid-quiz.
  const [questions] = useState(shipped);
  const make = useMessages();
  const { orientation, flip } = useFlip(side);
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState<'before' | 'position'>('before');
  const [attempts, setAttempts] = useState(0);
  const [solved, setSolved] = useState(false);
  const [tone, setTone] = useState<Tone>('idle');
  const [flash, setFlash] = useState<BoardFlash | null>(null);
  const [grade, setGrade] = useState<Grade | null>(null);
  const combo = useCombo();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [score, setScore] = useState({ first: 0, wrong: 0 });
  const [done, setDone] = useState<null | { passed: boolean | null; pct: number; queued?: boolean; rejected?: boolean }>(null);
  const moment = useMoment(openingId);
  const positions = useRef(new Map<string, boolean>());

  const q = questions[index];
  const total = questions.length;
  // A question is one position, so there is only ever one step back.
  const review = useMoveReview(
    !q ? [] : solved ? [q.position, q.answer] : !q.before ? [q.position] : shown === 'before' ? [q.before] : [q.before, q.position],
  );

  // Each question opens on the position before the opponent's move, then plays it in.
  useEffect(() => {
    if (!q) return;
    setMsgs([
      make({
        kind: 'intro',
        title: q.kind === 'deviation' ? q.prompt : 'Your move',
        text:
          q.kind === 'deviation'
            ? q.name
              ? `${q.name}. What do you play?`
              : 'They’ve left the main line. What do you play?'
            : 'Find the move from your repertoire.',
      }),
    ]);
    setShown(q.before ? 'before' : 'position');
    if (!q.before) return;
    const t = setTimeout(() => {
      setShown('position');
      play(q.position.from && q.before?.fen[squareIndex(q.position.to!)] !== '.' ? 'capture' : 'move', sound);
    }, 650);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  const isAnswer = (from: string, to: string) =>
    (from === q.answer.from && to === q.answer.to) || !!q.accept?.includes(from + to);

  const onMove = (from: string, to: string) => {
    if (solved || shown !== 'position') return;
    if (isAnswer(from, to)) {
      const first = attempts === 0;
      positions.current.set(positionKey(q.position), first);
      setScore((s) => ({ ...s, first: s.first + (first ? 1 : 0) }));
      setSolved(true);
      setTone('good');
      setGrade('correct');
      setFlash({ sq: to, from, kind: 'good' });
      if (first) combo.hit();
      play(q.position.fen[squareIndex(to)] !== '.' ? 'capture' : 'move', sound);
      play('good', sound);
      setMsgs((list) => [
        ...list,
        make({ kind: 'yours', grade: 'correct', title: `${q.answer.num} ✓`, html: q.explain }),
        ...(q.kind === 'deviation' && q.why
          ? [make({ kind: 'info', title: `About ${q.position.num}`, html: q.why })]
          : []),
      ]);
      return;
    }
    const yours = q.also?.find((m) => m.from === from && m.to === to);
    if (yours) {
      play('bad', sound);
      setFlash({ sq: to, from, kind: 'fine', bounce: true });
      setGrade('repertoire');
      setTone('info');
      setMsgs((list) => [
        ...list,
        make({
          kind: 'info',
          grade: 'repertoire',
          title: `${yours.num} is in your repertoire too`,
          text: `Chapter ${yours.chapter}, “${yours.name}”, plays it. This question asks for the move this chapter plays. Have another look.`,
        }),
      ]);
      return;
    }
    const verdict = verdictOf(q.position, from, to);
    const words = verdict && verdictWords(verdict, q.position, q.answer.num, q.answer.from && q.answer.to ? { from: q.answer.from, to: q.answer.to } : null);
    const fine = verdict?.sev === 'good';
    play('bad', sound);
    setFlash({ sq: to, from, kind: fine ? 'fine' : 'bad', verdict, bounce: true });
    const graded = gradeOf(verdict);
    setGrade(graded);
    setTone(fine ? 'info' : 'bad');
    combo.miss();
    if (attempts === 0) setScore((s) => ({ ...s, wrong: s.wrong + 1 }));
    setAttempts((a) => a + 1);
    setMsgs((list) => [
      ...list,
      make({
        kind: fine ? 'info' : 'oops',
        grade: graded,
        title: words?.title,
        text: `${words ? `${words.text} ` : ''}${attempts === 0 ? 'Have another look.' : `The answer is ${q.answer.num}. Play it to continue.`}`,
      }),
    ]);
  };

  const advance = async () => {
    if (index + 1 < total) {
      setIndex(index + 1);
      setAttempts(0);
      setSolved(false);
      setTone('idle');
      setGrade(null);
      setFlash(null);
      return;
    }
    const pct = Math.round((score.first / total) * 100);
    setDone({ passed: null, pct });
    setTone('done');
    play('done', sound);
    saveSession(
      {
        openingId,
        lineSlug,
        mode: mode === 'review' ? 'review' : 'quiz',
        correct: total,
        wrong: score.wrong,
        hints: 0,
        score: pct,
        positions: [...positions.current].map(([key, hit]) => ({ key, hit })),
      },
      (state) => {
        onSaved?.(state);
        if (state.status === 'saved') {
          setDone({ passed: mode === 'quiz' ? state.result.passed : true, pct });
          moment.settle();
        } else {
          setDone({ passed: false, pct, queued: state.status === 'queued', rejected: state.status === 'rejected' });
          moment.skip();
        }
      },
    );
  };

  usePrimaryKey(solved && !done ? advance : null);

  if (!q) {
    return (
      <div className="empty-state">
        <h1>Nothing to review</h1>
        <p>No positions here yet. Practise a line first.</p>
        <Link className="btn btn--primary" href={closeHref}>
          Back
        </Link>
      </div>
    );
  }

  const arrows: BoardArrow[] =
    attempts >= 2 && !solved && q.answer.from && q.answer.to
      ? [{ from: q.answer.from, to: q.answer.to, kind: 'hint' }]
      : [];

  const tryAgain = () => {
    setFlash(null);
    setGrade(null);
    setTone('idle');
  };

  const passes = mode === 'quiz' ? !!done && done.pct >= 80 : true;
  const back: EndAction = { label: 'Back to course', href: closeHref };
  const redo: EndAction = { label: mode === 'quiz' ? 'Try the quiz again' : 'Go again', onClick: restart };
  const onward = passes && next && mode === 'quiz' ? next : null;
  const primary: EndAction = done?.rejected ? back : onward ? { href: onward.href, label: onward.label, reload: onward.reload } : mode === 'quiz' ? redo : back;
  const handedOn = done && handoff ? handoff(passes) : null;
  const ending: Ending | undefined = done && !handedOn
    ? {
        eyebrow: title,
        title: mode !== 'quiz' ? 'Round done' : passes ? 'Quiz passed' : 'Not passed yet',
        note: mode === 'quiz' && !passes ? `${done.pct}% on the first try. 80% passes.` : null,
        status: done.passed === null ? 'saving' : done.queued ? 'queued' : done.rejected ? 'rejected' : 'saved',
        stats: [{ value: `${score.first}/${total}`, label: 'first try' }],
        cheer: done.pct >= 80 ? 'good' : 'mixed',
        moment: moment.state,
        primary,
        secondary: done.rejected ? undefined : primary === back ? redo : (onward?.also ?? back),
      }
    : undefined;

  const footer = handedOn ? (
    <HandoffFoot handoff={handedOn} />
  ) : done ? null : (
    <>
      <div className="foot__text">
        <strong>{solved ? (attempts === 0 ? 'Correct!' : 'Got there') : grade ? GRADE_LABEL[grade] : 'Your move'}</strong>
        <span>
          {solved
            ? `Question ${index + 1} of ${total}`
            : grade
              ? attempts >= 2
                ? `Follow the arrow: ${q.answer.num}`
                : 'Have another look.'
              : q.kind === 'deviation'
                ? q.prompt
                : 'From memory.'}
        </span>
      </div>
      {solved ? (
        <button type="button" className="btn btn--primary" onClick={advance}>
          {index + 1 < total ? 'Continue' : 'Finish'}
        </button>
      ) : grade ? (
        <button type="button" className="btn btn--primary" onClick={tryAgain}>
          Try again
        </button>
      ) : null}
    </>
  );

  return (
    <SessionFrame
      onFlip={flip}
      closeHref={closeHref}
      title={part ?? title}
      keepTitle={!!part}
      reading={!!handedOn && !handedOn.isLight}
      progress={(index + (solved ? 1 : 0)) / total}
      counter={`${index + 1}/${total}`}
      combo={combo.count}
      // A run that hands on isn't the end of the session: the news it earned waits for the real end.
      tone={handedOn ? (passes ? 'good' : 'bad') : tone}
      grade={done ? null : grade}
      end={ending}
      board={
        <SessionBoard
          review={review}
          orientation={orientation}
          movable={!solved && !done && shown === 'position' ? side : null}
          onMove={onMove}
          arrows={arrows}
          flash={flash}
          coordinates={coordinates}
          engine={engineView ? { hidden: !solved } : null}
        />
      }
      side={
        <>
          {q.sev ? <span className={`chip chip--${q.sev}`}>{SEV_LABEL[q.sev]}</span> : null}
          <Coach msgs={msgs} />
        </>
      }
      footer={footer}
    />
  );
}
