'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { BoardArrow, BoardFlash } from '@/components/Board';
import type { Graded } from '@/lib/cards';
import { colourName, otherTurn } from '@/lib/course';
import { GRADE_LABEL, gradeOf, verdictOf, verdictWords, type Grade } from '@/lib/engineView';
import { saveGrade, saveSession } from '@/lib/outbox';
import { comesBack, interval } from '@/lib/moments';
import { judgeTry, learnHref, retryRun, type Run, type Where, type WrongMove } from '@/lib/recall';
import { play, type SoundSet } from '@/lib/sound';
import { DONE_FOR_TODAY } from '@/lib/today';
import type { Severity, Variation } from '@/lib/types';
import { useCombo } from './Combo';
import { Coach, SessionFrame, useMessages, usePrimaryKey, type Msg, type Tone } from './Frame';
import { squareIndex } from './LineSession';
import { MomentList, useMoment, type Ending } from './Moment';
import { Place } from './Place';
import { MoveTape, SessionBoard, useMoveReview, type BoardStep } from './SessionBoard';
import '@/app/prep.css';
import '@/app/recall.css';

/* A round of Recall: the board replays the moves leading to each due position and the learner
   finds the move from memory. A right answer is graded and the round flows on. A wrong one is
   played out, crossed, scored where the course ships a score, and taken back for a second try; a
   second miss shows the move and makes the learner play it. Only the first try grades the card,
   and a missed position comes back a few runs later until it's found, as a replay of its line from
   the first move: the correction is part of the learning, not just the score. */

interface Props {
  runs: Run[];
  /** Due cards left for another round after this one. */
  remaining: number;
  /** What the end screen says when none are left: a round of one chapter says so. */
  caughtUp?: string;
  title: string;
  closeHref: string;
  againHref: string;
  sound: SoundSet;
  coordinates: boolean;
  /** Shown when the round has nothing to ask. */
  empty?: ReactNode;
  /**
   * The day's round hands on to the next item of today's plan (null once the day is done: a backlog's
   * second round is a round, `isRound`), and offers another round, labelled `another`.
   */
  daily?: { next: { label: string; href: string; reload?: boolean; isRound: boolean } | null; another: string; was: string };
  /** A Recall round from /recall/session: its answers count toward today's round. Practice of weak or game moves doesn't. */
  isRound?: boolean;
}

type Phase = 'replay' | 'ask' | 'tried' | 'reveal' | 'answered' | 'done';

interface Answer {
  openingId: string;
  course: string;
  num: string;
  hit: boolean;
  where: Where | null;
  isLearned: boolean;
  variation: Variation | null;
  graded?: Graded | null;
}

/** A wrong move on the board for a beat, before it's taken back. */
interface Tried {
  from: string;
  to: string;
  move: WrongMove;
  then: 'ask' | 'reveal';
}

const REPLAY_MS = 380;
const ANSWERED_MS = 1200;
const TRIED_MS = 1100;
/** The beat after a move on the way to a missed one, before the line plays on. */
const STEP_MS = 250;
/** Runs later that a missed move is asked again. */
const RETRY_GAP = 2;

const SEV_WORD: Record<Severity, string> = {
  playable: 'playable',
  inaccuracy: 'an inaccuracy',
  blunder: 'a mistake',
};

const PRAISE = ['Nice!', 'Correct!', 'Remembered!', 'That’s it!', 'Sharp!'];

function badgeFor(g: Graded | null) {
  if (!g) return 'Not saved';
  if (g.repeat) return 'Practised today';
  return `Next ${interval(g.days)}`;
}

/** "the London System", and "the Elephant Trap" rather than "the The Elephant Trap". */
const theCourse = (name: string) => (name.startsWith('The ') ? `the ${name.slice(4)}` : `the ${name}`);

/** Each run opens with the course it comes from, and the variation it replays as of its first question. */
function opening(run: Run): Omit<Msg, 'id'> {
  if (run.isReplay) {
    const where = run.asks.at(-1)!.where;
    return {
      kind: 'hint',
      title: 'Play the line again',
      text: `From the first move up to the one you missed in ${theCourse(run.course)}${where ? `, in ${where.chapter ? `chapter ${where.chapter}, ` : 'the sideline '}“${where.name}”` : ''}. You play your moves and the other side plays itself. Nothing here is graded.`,
    };
  }
  const { variation, where } = run.asks[0];
  const place = variation
    ? `${variation.name} (${variation.eco})${where ? `, ${where.chapter ? `chapter ${where.chapter}` : 'a sideline'}` : ''}. `
    : '';
  return {
    kind: 'intro',
    title: run.course,
    text:
      place +
      (run.asks.length > 1
        ? `${run.asks.length} moves to find in this line. You play ${colourName(run.side)}.`
        : `Find your move. You play ${colourName(run.side)}.`),
  };
}

export default function RecallSession({
  runs,
  remaining: left,
  caughtUp = 'Nothing else is due. All caught up.',
  title,
  closeHref,
  againHref,
  sound,
  coordinates,
  empty = null,
  daily: dailyNow,
  isRound = false,
}: Props) {
  // Saving the round revalidates the page with a fresh one: hold the round this one started with.
  const [queue, setQueue] = useState<Run[]>(runs);
  const [remaining] = useState(left);
  const [daily] = useState(dailyNow);
  const [total] = useState(() => runs.reduce((n, run) => n + run.asks.length, 0));
  const [r, setR] = useState(0);
  const run = queue[r] as Run | undefined;
  const [ply, setPly] = useState(run?.start ?? 0);
  const [k, setK] = useState(0);
  const [phase, setPhase] = useState<Phase>('replay');
  /** Wrong tries at the question being asked. */
  const [misses, setMisses] = useState(0);
  const [tried, setTried] = useState<Tried | null>(null);
  const [undo, setUndo] = useState<{ from: string; to: string } | null>(null);
  /** A try at this question has moved the bar, so it no longer hides the position's score. */
  const [barShown, setBarShown] = useState(false);
  /** How long the answered move stays before the round moves on by itself; null waits for Continue. */
  const [advanceIn, setAdvanceIn] = useState<number | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [tone, setTone] = useState<Tone>('idle');
  const [flash, setFlash] = useState<BoardFlash | null>(null);
  const [grade, setGrade] = useState<Grade | null>(null);
  const make = useMessages();
  const [msgs, setMsgs] = useState<Msg[]>(() => (run ? [make(opening(run))] : []));
  const combo = useCombo();
  const [answers, setAnswers] = useState<Answer[]>([]);
  const moment = useMoment(null);
  const [saved, setSaved] = useState<Ending['status']>('saving');
  const askedAt = useRef(0);
  const say = (m: Omit<Msg, 'id'>) => {
    const msg = make(m);
    setMsgs((list) => [...list, msg]);
    return msg.id;
  };
  const tag = (id: number, patch: Partial<Msg>) =>
    setMsgs((list) => list.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  const ask = run?.asks[k];
  const expected = ask && run ? run.plies[ask.at + 1] : undefined;
  /** A move of the learner's on the replay to a missed one, before it: ungraded, and shown when it's wrong. */
  const isOnTheWay = !!run?.isReplay && k < run.asks.length - 1;
  const played: BoardStep[] = run ? run.plies.slice(0, ply + 1) : [];
  const review = useMoveReview(
    tried && run
      ? [
          ...played,
          {
            fen: tried.move.fen,
            from: tried.from,
            to: tried.to,
            check: tried.move.check,
            turn: run.side,
            san: tried.move.san,
            num: `${expected?.num.match(/^\d+\.+/)?.[0] ?? ''}${tried.move.san}`,
            ev: tried.move.ev,
            mate: tried.move.mate,
          },
        ]
      : played,
  );
  const rewind = ask?.where && ask.isLearned && run ? { href: learnHref(run.openingId, ask.where), label: 'Rewind in Learn' } : undefined;

  // The replay: the line plays itself up to the next question.
  useEffect(() => {
    if (phase !== 'replay' || !run || !ask) return;
    if (ply >= ask.at) {
      setPhase('ask');
      askedAt.current = performance.now();
      return;
    }
    const t = setTimeout(
      () => {
        const move = run.plies[ply + 1];
        play(run.plies[ply].fen[squareIndex(move.to!)] !== '.' ? 'capture' : 'move', sound);
        setPly(ply + 1);
      },
      ply === run.start ? 650 : REPLAY_MS,
    );
    return () => clearTimeout(t);
  }, [phase, ply, run, ask, sound]);

  // Grades read how long the answer took, and checking the line isn't hesitating over the move.
  useEffect(() => {
    if (phase !== 'ask' || !review.isReviewing) return;
    const startedAt = performance.now();
    return () => {
      askedAt.current += performance.now() - startedAt;
    };
  }, [phase, review.isReviewing]);

  const finish = useCallback(
    (all: Answer[]) => {
      setPhase('done');
      setTone('done');
      play('done', sound);
      const byCourse = new Map<string, { openingId: string; correct: number; wrong: number }>();
      for (const a of all) {
        const c = byCourse.get(a.openingId) ?? { openingId: a.openingId, correct: 0, wrong: 0 };
        if (a.hit) c.correct++;
        else c.wrong++;
        byCourse.set(a.openingId, c);
      }
      let waiting = byCourse.size;
      let worst: Ending['status'] = 'saved';
      for (const c of byCourse.values()) {
        saveSession({ ...c, lineSlug: null, mode: 'review', hints: 0, score: null, positions: [] }, (state) => {
          if (state.status === 'rejected' || (state.status === 'queued' && worst === 'saved')) worst = state.status;
          if (--waiting) return;
          setSaved(worst);
          if (worst !== 'saved') moment.skip();
          else moment.settle();
        });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sound],
  );

  const advance = useCallback(() => {
    if (!run) return;
    setAdvanceIn(null);
    setFlash(null);
    setGrade(null);
    setTone('idle');
    setMisses(0);
    setTried(null);
    setUndo(null);
    setBarShown(false);
    if (k + 1 < run.asks.length) {
      setK(k + 1);
      setPhase('replay');
    } else if (r + 1 < queue.length) {
      // Moved together, so no render pairs the next run with this one's position.
      setR(r + 1);
      setPly(queue[r + 1].start);
      setK(0);
      setPhase('replay');
      say(opening(queue[r + 1]));
    } else {
      finish(answers);
    }
  }, [run, k, r, queue, finish, answers]);

  useEffect(() => {
    if (phase !== 'answered' || advanceIn === null || review.isReviewing) return;
    const t = setTimeout(advance, advanceIn);
    return () => clearTimeout(t);
  }, [phase, advanceIn, advance, review.isReviewing]);

  // The wrong move stays a beat, then slides back for the next try or the answer.
  useEffect(() => {
    if (phase !== 'tried' || !tried) return;
    const t = setTimeout(() => {
      play('move', sound);
      setUndo({ from: tried.to, to: tried.from });
      setTried(null);
      setFlash(null);
      setTone(tried.then === 'reveal' ? 'bad' : 'idle');
      setPhase(tried.then);
    }, TRIED_MS);
    return () => clearTimeout(t);
  }, [phase, tried, sound]);

  /** Saves a first attempt and tags the coach's message with when the move comes back. */
  const gradeCard = (hit: boolean, msgId: number) => {
    if (!run || !ask || !expected) return;
    const answer: Answer = {
      openingId: run.openingId,
      course: run.course,
      num: expected.num,
      hit,
      where: ask.where,
      isLearned: ask.isLearned,
      variation: ask.variation,
    };
    setAnswers((list) => [...list, answer]);
    const ms = Math.round(performance.now() - askedAt.current);
    saveGrade({ openingId: run.openingId, key: ask.key, hit, ms, recall: isRound }, (state) => {
      if (state.status !== 'saved') {
        answer.graded = null;
        tag(msgId, { badge: state.status === 'queued' ? 'Will sync' : 'Not saved' });
        return;
      }
      const g = state.result.graded;
      answer.graded = g;
      tag(msgId, { badge: badgeFor(g) });
      if (g?.mastered) {
        say({ kind: 'done', title: '★ In long-term memory', text: `${expected.num} in ${theCourse(run.course)} won’t need asking for weeks.` });
        play('done', sound);
      }
    });
  };

  /** The first miss at a question: graded unless this is already a replay, and replayed later. */
  const missed = (msgId: number) => {
    if (!run || !ask) return;
    if (judgeTry(misses, false, !!run.isReplay).grade !== null) gradeCard(false, msgId);
    if (misses > 0) return;
    // The combo counts graded first tries, so a replay neither adds to it nor ends it.
    if (!run.isReplay) combo.miss();
    // Found again later in the round, a miss is relearned while the correction is fresh.
    const again = retryRun(run, ask);
    setQueue((q) => {
      const at = Math.min(q.length, r + 1 + RETRY_GAP);
      return [...q.slice(0, at), again, ...q.slice(at)];
    });
  };

  const wrongTry = (from: string, to: string, capture: boolean) => {
    if (!run || !ask || !expected) return;
    const { reveal } = judgeTry(misses, false, !!run.isReplay);
    const position = run.plies[ask.at];
    const alt = ask.alternatives.find((a) => a.from === from && a.to === to);
    const verdict = verdictOf(position, from, to, alt?.sev);
    const words = verdict && verdictWords(verdict, position, expected.num, { from: expected.from!, to: expected.to! });
    const then = reveal ? `The move here is ${expected.num}. Play it to lock it in.` : 'Taking it back. Have another go.';
    const move = ask.wrong?.[from + to];
    play(capture ? 'capture' : 'move', sound);
    play('bad', sound);
    setTone('bad');
    const graded = gradeOf(verdict);
    setGrade(graded);
    setUndo(null);
    const id = say({
      ...(alt
        ? { kind: verdict?.sev === 'good' ? 'info' : 'oops', title: `${alt.san} is ${SEV_WORD[alt.sev]}${alt.name ? ` (${alt.name})` : ''}`, html: `${alt.why} <em>${then}</em>` }
        : { kind: verdict?.sev === 'good' ? 'info' : 'oops', title: words?.title ?? 'Not this time', text: `${words ? `${words.text} ` : ''}${then}` }),
      link: reveal ? rewind : undefined,
      grade: graded,
    });
    missed(id);
    setMisses(misses + 1);
    const kind = verdict?.sev === 'good' ? 'fine' : 'bad';
    if (move) {
      if (move.ev !== undefined) setBarShown(true);
      setTried({ from, to, move, then: reveal ? 'reveal' : 'ask' });
      setFlash({ sq: to, from, kind, verdict });
      setPhase('tried');
    } else {
      setFlash({ sq: to, from, kind, verdict, bounce: true });
      setPhase(reveal ? 'reveal' : 'ask');
    }
  };

  /** The line's move, or another taught one, on the way to a missed move: the line plays on. */
  const stepOn = (move: string, capture: boolean) => {
    if (!ask || !expected) return;
    play(capture ? 'capture' : 'move', sound);
    setUndo(null);
    setFlash({ sq: expected.to!, from: expected.from!, kind: 'good' });
    setTone('idle');
    setPly(ask.at + 1);
    const also = ask.also.find((a) => a.move === move);
    if (also) say({ kind: 'yours', title: `${also.num} ✓`, text: `Also in your repertoire. This line goes on with ${expected.num}.` });
    setAdvanceIn(also ? ANSWERED_MS : STEP_MS);
    setPhase('answered');
  };

  /** A wrong move on the way to a missed one costs nothing: the line's move is shown to play. */
  const showOnTheWay = () => {
    if (!expected) return;
    setTone('info');
    say({ kind: 'hint', title: `The line goes ${expected.num}`, text: 'Play the arrow to carry on.' });
    setPhase('reveal');
  };

  const onMove = (from: string, to: string) => {
    if (!run || !ask || !expected) return;
    const capture = run.plies[ask.at].fen[squareIndex(to)] !== '.';
    if (isOnTheWay && ((phase === 'ask' && ask.accept.includes(from + to)) || (phase === 'reveal' && from === expected.from && to === expected.to))) {
      stepOn(from + to, capture);
      return;
    }
    if (isOnTheWay && phase === 'ask') {
      play('bad', sound);
      setUndo(null);
      setFlash({ sq: to, from, kind: 'bad', bounce: true });
      showOnTheWay();
      return;
    }
    if (phase === 'ask' && ask.accept.includes(from + to)) {
      const { grade: first } = judgeTry(misses, true, !!run.isReplay);
      play(capture ? 'capture' : 'move', sound);
      play('good', sound);
      setUndo(null);
      setFlash({ sq: expected.to!, from: expected.from!, kind: 'good' });
      setGrade('correct');
      setTone('good');
      setPly(ask.at + 1);
      // Another repertoire move is right too; the board goes on with the line this run replays.
      const also = ask.also.find((a) => a.move === from + to);
      const aside = also ? `Also in your repertoire. This line goes on with ${expected.num}.` : '';
      const title = `${also?.num ?? expected.num} ✓`;
      if (first === null) {
        say({
          kind: 'yours',
          grade: 'correct',
          title,
          text: `${aside ? `${aside} ` : ''}${misses ? 'Found it on the second try. It comes back once more this round.' : 'Found it this time.'}`,
          link: misses ? rewind : undefined,
        });
      } else {
        combo.hit();
        const id = say({ kind: 'yours', grade: 'correct', title, ...(also ? { text: aside } : { html: expected.note }), badge: 'Saving…' });
        gradeCard(true, id);
      }
      setAdvanceIn(ANSWERED_MS);
      setPhase('answered');
      return;
    }
    if (phase === 'reveal' && from === expected.from && to === expected.to) {
      play(capture ? 'capture' : 'move', sound);
      setUndo(null);
      setFlash({ sq: to, from, kind: 'good' });
      setTone('info');
      setPly(ask.at + 1);
      say({ kind: 'yours', title: expected.num, html: expected.note ?? undefined, text: expected.note ? undefined : 'It comes back in a moment.' });
      setAdvanceIn(null);
      setPhase('answered');
      return;
    }
    if (phase === 'ask') {
      wrongTry(from, to, capture);
      return;
    }
    if (phase === 'reveal') {
      play('bad', sound);
      setFlash({ sq: to, from, kind: 'bad', bounce: true });
    }
  };

  const showMe = () => {
    if (phase !== 'ask' || !expected) return;
    if (isOnTheWay) {
      setUndo(null);
      setFlash(null);
      showOnTheWay();
      return;
    }
    play('bad', sound);
    setTone('bad');
    setUndo(null);
    setFlash(null);
    const id = say({ kind: 'hint', title: `The move is ${expected.num}`, text: 'Play it to lock it in.', link: rewind });
    missed(id);
    setPhase('reveal');
  };

  usePrimaryKey(phase === 'answered' ? advance : null);

  if (!run) return empty;
  const hits = answers.filter((a) => a.hit).length;
  const orientation = flipped ? otherTurn(run.side) : run.side;
  const arrows: BoardArrow[] =
    phase === 'reveal' && expected?.from && expected.to ? [{ from: expected.from, to: expected.to, kind: 'hint' }] : [];
  const barOn = !isOnTheWay && (barShown || phase === 'reveal' || phase === 'answered' || phase === 'done');
  // A wrong move the course has no score for leaves the bar where it was.
  const engine = run.engineView ? { hidden: !barOn, upTo: tried && tried.move.ev === undefined ? ask?.at : undefined } : null;

  const longTerm = answers.filter((a) => a.graded?.mastered).length;
  const back = { label: remaining > 0 ? 'Done for now' : 'Done', href: closeHref };
  const again = { label: daily ? daily.another : 'Next round', href: againHref, reload: true };
  const [primary, secondary] = !daily
    ? remaining > 0
      ? [again, back]
      : [back]
    : daily.next?.isRound
      ? [{ ...daily.next, href: againHref, reload: true }, DONE_FOR_TODAY]
      : [daily.next ?? DONE_FOR_TODAY, remaining > 0 ? again : undefined];
  const rows = comesBack(answers.map((a) => ({ num: a.num, hit: a.hit, days: a.graded ? a.graded.days : null, repeat: !!a.graded?.repeat })));
  const ending: Ending | undefined =
    phase === 'done'
      ? {
          eyebrow: title,
          title: hits === answers.length ? 'Every move remembered' : 'Round done',
          note:
            remaining > 0
              ? `${daily ? `${daily.was} ` : ''}${remaining} more ${remaining === 1 ? 'move is' : 'moves are'} due${daily && !daily.next?.isRound ? ' and can wait' : ''}.`
              : caughtUp,
          status: saved,
          stats: [
            { value: `${hits}/${answers.length}`, label: 'first try' },
            ...(longTerm ? [{ value: String(longTerm), label: 'into long-term memory' }] : []),
          ],
          cheer: answers.filter((a) => !a.hit).length * 5 <= answers.length ? 'good' : 'mixed',
          moment: moment.state,
          primary,
          secondary,
          detail: rows.length ? (
            <MomentList title="Comes back in Recall">
              {rows.map((row) => {
                const miss = row.at === undefined ? null : answers[row.at];
                return (
                  <li key={`${row.label}-${row.when}-${row.at ?? ''}`} className={row.hit ? undefined : 'moment__miss'}>
                    <b>{row.label}</b>
                    <span>
                      {miss ? `${miss.course}${miss.where ? `, ${miss.where.name}` : ''}` : row.note}
                      {miss?.where && miss.isLearned ? (
                        <>
                          {' '}
                          <Link href={learnHref(miss.openingId, miss.where)}>Rewind in Learn</Link>
                        </>
                      ) : null}
                    </span>
                    <em>{row.when}</em>
                  </li>
                );
              })}
            </MomentList>
          ) : null,
        }
      : undefined;

  const onTheWayFoot =
    run.isReplay && (isOnTheWay || phase === 'replay')
      ? phase === 'reveal'
        ? ['Play the arrow', `The line goes ${expected?.num}.`]
        : phase === 'replay'
          ? ['Play the line again', 'Up to the move you missed.']
          : [phase === 'answered' ? 'On the way' : 'Your move', `Move ${k + 1} of ${run.asks.length}, up to the one you missed.`]
      : null;
  const footer =
    phase === 'done' ? null : onTheWayFoot ? (
      <>
        <div className="foot__text">
          <strong>{onTheWayFoot[0]}</strong>
          <span>{onTheWayFoot[1]}</span>
        </div>
        {phase === 'ask' ? (
          <button type="button" className="btn btn--ghost" onClick={showMe}>
            Show me
          </button>
        ) : null}
      </>
    ) : (
      <>
        <div className="foot__text">
          <strong>
            {phase === 'answered'
              ? tone === 'good'
                ? misses
                  ? 'Got there'
                  : PRAISE[answers.length % PRAISE.length]
                : 'Locked in'
              : phase === 'tried'
                ? grade
                  ? GRADE_LABEL[grade]
                  : 'Not this one'
                : phase === 'reveal'
                  ? 'Play the arrow'
                  : phase === 'ask'
                    ? misses
                      ? 'One more try'
                      : run.isReplay
                        ? 'The move you missed'
                        : 'Your move'
                    : 'Watch the line'}
          </strong>
          <span>
            {phase === 'ask'
              ? 'From memory.'
              : phase === 'tried'
                ? tried?.then === 'reveal'
                  ? 'The answer is next.'
                  : 'Taking it back.'
                : phase === 'reveal'
                  ? `The move is ${expected?.num}`
                  : phase === 'answered' && (tone !== 'good' || misses)
                    ? 'You’ll get it again this round.'
                    : run.course}
          </span>
        </div>
        {phase === 'ask' ? (
          <button type="button" className="btn btn--ghost" onClick={showMe}>
            Show me
          </button>
        ) : null}
        {phase === 'answered' ? (
          <button type="button" className="btn btn--primary" onClick={advance}>
            Continue
          </button>
        ) : null}
      </>
    );

  return (
    <SessionFrame
      onFlip={() => setFlipped((f) => !f)}
      closeHref={closeHref}
      title={title}
      progress={total ? answers.length / total : 0}
      counter={`${answers.length}/${total}`}
      combo={combo.count}
      tone={tone}
      grade={phase === 'tried' || (phase === 'answered' && tone === 'good') ? grade : null}
      end={ending}
      board={
        <SessionBoard
          review={review}
          orientation={orientation}
          movable={phase === 'ask' || phase === 'reveal' ? run.side : null}
          onMove={onMove}
          arrows={arrows}
          flash={flash}
          undo={undo}
          coordinates={coordinates}
          engine={engine}
        />
      }
      side={
        phase === 'done' ? (
          <Coach msgs={msgs} />
        ) : (
          <>
            {run.isReplay ? <p className="recall-replay">Play the line again, up to the move you missed</p> : null}
            <Place course={run.course} variation={ask?.variation ?? null} where={ask?.where ?? null} />
            {ask?.game ? (
              <Link href={ask.game.href} className="from-game">
                From your game vs {ask.game.opponent}, move {ask.game.move}
              </Link>
            ) : null}
            <Coach msgs={msgs} />
            <MoveTape review={review} marks={run.engineView} />
          </>
        )
      }
      footer={footer}
    />
  );
}
