'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BoardArrow, BoardFlash } from '@/components/Board';
import { colourName, positionKey, stepPassed, type ChapterMove } from '@/lib/course';
import { GRADE_LABEL, gradeOf, verdictOf, verdictWords, type Grade } from '@/lib/engineView';
import { saveSession, type SaveState } from '@/lib/outbox';
import { play, type SoundSet } from '@/lib/sound';
import type { Line, Severity, Turn } from '@/lib/types';
import { useAgainRound } from './AgainRound';
import { useCombo } from './Combo';
import { MoveTape, SessionBoard, useMoveReview } from './SessionBoard';
import { useFlip } from './useFlip';
import { Coach, CoachVoice, SessionFrame, useMessages, usePrimaryKey, type Msg, type Tone, type Voice } from './Frame';
import { useMoment, type EndAction, type Ending } from './Moment';
import { useNarration, type NarrationProps } from './useNarration';

/* Learn, Drill and Recall: one line, played from the learner's chair. The opponent's moves play
   themselves; the learner's are asked. What changes between the three is how much help there is:
   Learn shows the move and why, Drill hides it but offers hints and the coach's notes, Recall is
   the line from memory with the commentary held back until the end. */

export interface Alternative {
  san: string;
  from: string;
  to: string;
  sev: Severity;
  why: string;
  name?: string;
}

/** A run that hands on instead of ending: one line and one button where the end screen would be. */
export interface Handoff {
  title: string;
  text: string;
  label: string;
  onGo: () => void;
}

interface Props {
  mode: 'learn' | 'drill' | 'recall';
  openingId: string;
  title: string;
  line: Line;
  side: Turn;
  /** The authored alternatives to the learner's move, by the ply index the move is played from. */
  alternatives: Record<number, Alternative[]>;
  /** Moves other chapters play from the same position, by the same ply index: right, just not this chapter's. */
  repertoire: Record<number, ChapterMove[]>;
  closeHref: string;
  next: { href: string; label: string } | null;
  sound: SoundSet;
  coordinates: boolean;
  /** Opening moves shared with an earlier chapter, which the learner may skip. */
  shared: { plies: number; chapter: string } | null;
  /** Learn only: the recorded coach, when this line has been narrated. */
  narration: NarrationProps | null;
  engineView: boolean;
  /** A deep link (`?ply=`) into Drill, or into Learn of a learned chapter: the board opens on this ply, the moves before it played. */
  startAt?: number | null;
  /** Learn only: the lesson's Drill, which follows on the same board without an end screen between. */
  drill?: { title: string; next: { href: string; label: string } | null; shared: Props['shared'] };
  /** Part of a longer session: given whether the run passed, how it hands on. */
  handoff?: (passed: boolean) => Handoff;
  onSaved?: (state: SaveState<{ passed: boolean }>) => void;
  /** The chapter's number, for a lesson's end: a sideline has none. */
  chapter?: number | null;
  /** Drill only: the chapter's Learn is done, so this run finishes the lesson. */
  learnt?: boolean;
}

const SEV_WORD: Record<Severity, string> = {
  playable: 'a playable move',
  inaccuracy: 'an inaccuracy',
  blunder: 'a mistake',
};

const OPPONENT_DELAY = { learn: 900, drill: 650, recall: 450 } as const;

export default function LineSession({ drill, ...props }: Props) {
  const [run, setRun] = useState(0);
  const [drilling, setDrilling] = useState(false);
  const restart = () => setRun((r) => r + 1);
  if (drill && drilling) {
    return <Run key={`drill-${run}`} {...props} {...drill} mode="drill" narration={null} startAt={null} learnt restart={restart} />;
  }
  const handoff = drill
    ? () => ({ title: 'Line learned', text: 'Same line, no arrows this time.', label: 'Play it back', onGo: () => setDrilling(true) })
    : props.handoff;
  return <Run key={run} {...props} handoff={handoff} restart={restart} />;
}

function Run({
  mode,
  openingId,
  title,
  line,
  side,
  alternatives,
  repertoire,
  closeHref,
  next,
  sound,
  coordinates,
  shared,
  narration,
  engineView,
  startAt,
  handoff,
  onSaved,
  chapter,
  learnt = false,
  restart,
}: Omit<Props, 'drill'> & { restart: () => void }) {
  const plies = line.plies;
  const last = plies.length - 1;
  const opensAt = line.start ?? 0;
  const [start, setStart] = useState(startAt ?? opensAt);
  const mine = plies.map((p, i) => i > start && p.turn === side);
  const asked = mine.filter(Boolean).length;
  const opponent = colourName(side === 'w' ? 'b' : 'w');

  const make = useMessages();
  const { orientation, flip } = useFlip(side);
  const [ply, setPly] = useState(startAt ?? opensAt);
  const review = useMoveReview(plies.slice(0, ply + 1));
  const [msgs, setMsgs] = useState<Msg[]>(() => [
    make({ kind: 'intro', title: line.name, html: line.note, clip: 'intro' }),
    ...(line.record
      ? [
          make({
            kind: 'info',
            text: `In ${line.record.games.toLocaleString('en-GB')} master games that reached ${line.plies[line.record.at]?.num ?? 'this line'}: White won ${line.record.white}%, ${line.record.draw}% were drawn, Black won ${line.record.black}%.`,
          }),
        ]
      : []),
    make({
      kind: 'info',
      text:
        mode === 'learn'
          ? `You play ${colourName(side)}. Follow the arrows: every move comes with the reason for it.`
          : mode === 'drill'
            ? `You play ${colourName(side)}. Find each move yourself. Tap Hint if you get stuck.`
            : `You play ${colourName(side)}. The whole line from memory: no hints, and the notes wait until the end.`,
    }),
    ...(startAt ? [make({ kind: 'info', text: `Starting after ${plies[startAt].num}. The moves before it are on the move list.` })] : []),
  ]);
  const [tone, setTone] = useState<Tone>('idle');
  const [flash, setFlash] = useState<BoardFlash | null>(null);
  const [grade, setGrade] = useState<Grade | null>(null);
  const combo = useCombo();
  const [wrongHere, setWrongHere] = useState(0);
  // 0 no help, 1 the piece to move is lit, 2 the arrow shows the move.
  const [hintLevel, setHintLevel] = useState(0);
  const hinted = hintLevel > 0;
  const [stats, setStats] = useState({ correct: 0, wrong: 0, hints: 0 });
  const [done, setDone] = useState<null | { passed: boolean | null; queued?: boolean; rejected?: boolean }>(null);
  const positions = useRef(new Map<string, boolean>());
  const say = (m: Omit<Msg, 'id'>) => setMsgs((list) => [...list, make(m)]);
  const moment = useMoment(openingId, mode === 'learn');
  const again = useAgainRound({
    plies,
    side,
    sound,
    engineView,
    setPly,
    say,
    onDone: () => {
      setTone('done');
      play('done', sound);
    },
  });

  const yourTurn = ply < last && mine[ply + 1];
  const expected = plies[ply + 1];

  const narrator = useNarration(narration);
  const { speak, speaking } = narrator;
  const voice = useMemo<Voice | undefined>(
    () =>
      narrator.available
        ? {
            on: narrator.on,
            speaking: narrator.speaking,
            blocked: narrator.blocked,
            toggle: narrator.toggle,
            replay: (clip) => narrator.speak(clip, true),
            resume: narrator.resume,
          }
        : undefined,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [narrator.available, narrator.on, narrator.speaking, narrator.blocked],
  );

  useEffect(() => speak('intro'), [speak]);

  // Learn reads the reason for your move as it's asked.
  useEffect(() => {
    if (yourTurn && !done) speak(`p${ply + 1}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ply]);

  /** Saves the run. `held`: the misses come back first, so the end screen and its sound wait for them. */
  const finish = useCallback(
    (final: typeof stats, held: boolean) => {
      setDone({ passed: null });
      if (!held) {
        setTone('done');
        play('done', sound);
      }
      saveSession(
        {
          openingId,
          lineSlug: line.slug,
          mode,
          ...final,
          score: null,
          ...(startAt ? { partial: true } : {}),
          positions:
            mode === 'learn'
              ? []
              : [...positions.current].map(([key, hit]) => ({ key, hit })),
        },
        (state) => {
          onSaved?.(state);
          if (state.status === 'saved') {
            setDone({ passed: state.result.passed });
            moment.settle();
          } else if (state.status === 'queued') {
            setDone({ passed: false, queued: true });
            moment.skip();
          } else {
            setDone({ passed: false, rejected: true });
            moment.skip();
            say({ kind: 'oops', text: 'This run can’t be saved: the chapter has changed since you opened it.' });
          }
        },
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [openingId, line.slug, mode, sound, startAt],
  );

  // The opponent's moves play themselves, once the coach has finished speaking; the end of the
  // line ends the session.
  useEffect(() => {
    if (done || speaking) return;
    if (ply === last) {
      if (mode === 'recall') {
        setMsgs((list) => [
          ...list,
          make({ kind: 'info', title: 'Why each of your moves is played' }),
          ...plies
            .filter((p, i) => mine[i] && p.note)
            .map((p) => make({ kind: 'yours', title: p.num, html: p.note })),
        ]);
      }
      // A sideline's reason names the answer, so Drill keeps it until the moves are played.
      if (mode === 'drill' && opensAt) say({ kind: 'info', title: 'Why this matters', html: plies[opensAt + 1].note });
      if (line.plan) {
        const plan = line.plan;
        const next = plan.next?.length ? `<ul>${plan.next.map((n) => `<li>${n}</li>`).join('')}</ul>` : '';
        const endgame = plan.endgame ? `<p><b>If the queens come off:</b> ${plan.endgame}</p>` : '';
        say({ kind: 'done', title: 'Where this leaves you', html: `${plan.point}${next}${endgame}`, clip: 'plan' });
        speak('plan');
      }
      const missed = mode === 'learn' ? [] : plies.flatMap((p, i) => (mine[i + 1] && positions.current.get(positionKey(p)) === false ? [i] : []));
      void finish(stats, missed.length > 0);
      if (missed.length) again.start(missed);
      return;
    }
    if (mine[ply + 1]) return;
    const t = setTimeout(() => {
      const move = plies[ply + 1];
      play(plies[ply].fen[squareIndex(move.to!)] !== '.' ? 'capture' : 'move', sound);
      setFlash(null);
      setGrade(null);
      setTone('idle');
      setPly(ply + 1);
      say({
        kind: 'theirs',
        title: `${opponent} plays ${move.num}`,
        html: mode === 'recall' || (mode === 'drill' && opensAt && ply === opensAt) ? null : move.note,
        clip: `p${ply + 1}`,
      });
      speak(`p${ply + 1}`);
    }, ply === 0 ? 700 : OPPONENT_DELAY[mode]);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ply, done, speaking]);

  const onMove = (from: string, to: string) => {
    if (!yourTurn || done) return;
    if (from === expected.from && to === expected.to) {
      const clean = wrongHere === 0 && !hinted;
      narrator.stop();
      positions.current.set(positionKey(plies[ply]), clean);
      const nextStats = { ...stats, correct: stats.correct + 1 };
      setStats(nextStats);
      play(plies[ply].fen[squareIndex(to)] !== '.' ? 'capture' : 'move', sound);
      play('good', sound);
      if (clean && mode !== 'learn') combo.hit();
      setFlash({ sq: to, from, kind: 'good' });
      setGrade('correct');
      setTone('good');
      say({
        kind: 'yours',
        grade: 'correct',
        title: `${expected.num} ✓`,
        html: mode === 'recall' || mode === 'learn' ? null : expected.note,
      });
      setWrongHere(0);
      setHintLevel(0);
      setPly(ply + 1);
      return;
    }
    const yours = repertoire[ply]?.find((m) => m.from === from && m.to === to);
    if (yours) {
      play('bad', sound);
      setFlash({ sq: to, from, kind: 'fine', bounce: true });
      setGrade('repertoire');
      setTone('info');
      say({
        kind: 'info',
        grade: 'repertoire',
        title: `${yours.num} is in your repertoire too`,
        text: `Chapter ${yours.chapter}, “${yours.name}”, plays it. ${
          mode === 'learn' ? `This chapter plays ${expected.num}.` : 'This chapter plays something else here. Try again.'
        }`,
      });
      return;
    }
    const alt = alternatives[ply]?.find((a) => a.from === from && a.to === to);
    const verdict = verdictOf(plies[ply], from, to, alt?.sev);
    // Learn shows the course's move with its arrow, so only there does the coach name it.
    const course = { from: expected.from!, to: expected.to!, num: mode === 'learn' ? expected.num : undefined };
    const words = verdict && verdictWords(verdict, plies[ply], expected.num, course);
    const fine = verdict?.sev === 'good';
    play('bad', sound);
    setFlash({ sq: to, from, kind: fine ? 'fine' : 'bad', verdict, bounce: true });
    const graded = gradeOf(verdict);
    setGrade(graded);
    setTone(fine ? 'info' : 'bad');
    if (mode === 'learn') {
      say({ kind: fine ? 'info' : 'oops', grade: graded, title: words?.title, text: `${words ? `${words.text} ` : ''}Follow the arrow: this line plays ${expected.num}.` });
      return;
    }
    if (wrongHere === 0) setStats((s) => ({ ...s, wrong: s.wrong + 1 }));
    combo.miss();
    setWrongHere((n) => n + 1);
    if (mode === 'recall') {
      say({ kind: fine ? 'info' : 'oops', grade: graded, title: words?.title ?? 'Not this time', text: `${words ? `${words.text} ` : ''}The move here is ${expected.num}. Play it to carry on.` });
      return;
    }
    if (alt) {
      say({
        kind: fine ? 'info' : 'oops',
        grade: graded,
        title: `${alt.san} is ${SEV_WORD[alt.sev]}${alt.name ? ` (${alt.name})` : ''}`,
        html: `${alt.why} ${words && !fine ? `${words.text} ` : ''}<em>The course plays something else here. Try again.</em>`,
      });
    } else if (words) {
      say({ kind: fine ? 'info' : 'oops', grade: graded, title: words.title, text: `${words.text} ${wrongHere >= 1 ? 'Follow the arrow.' : 'Try again.'}` });
    } else {
      say({
        kind: 'oops',
        grade: graded,
        text: wrongHere >= 1 ? 'Still not it. Follow the arrow.' : 'Not the course move. Try again.',
      });
    }
  };

  // Help comes in two steps, the way a coach would give it: which piece, then where it goes.
  const canSkip = !!shared && start === 0 && stats.correct === 0 && stats.wrong === 0 && ply < shared.plies;
  const skip = () => {
    if (!shared) return;
    setStart(shared.plies);
    setPly(shared.plies);
    setFlash(null);
    setGrade(null);
    setTone('idle');
    say({
      kind: 'info',
      text: `Skipped to ${plies[shared.plies].num}: the moves before it are the same as “${shared.chapter}”.`,
    });
  };

  const hint = () => {
    if (!yourTurn || hintLevel >= 2 || mode !== 'drill') return;
    if (hintLevel === 0) {
      setStats((s) => ({ ...s, hints: s.hints + 1 }));
      combo.miss();
      setFlash({ sq: expected.from!, kind: 'hint' });
      say({ kind: 'hint', text: 'This piece moves. Where to?' });
    } else {
      say({ kind: 'hint', text: 'The arrow shows the move.' });
    }
    setHintLevel(hintLevel + 1);
  };

  const showAnswer =
    yourTurn && (mode === 'learn' || hintLevel >= 2 || (mode === 'drill' && wrongHere >= 2) || (mode === 'recall' && wrongHere > 0));
  const arrows: BoardArrow[] =
    showAnswer && expected.from && expected.to
      ? [{ from: expected.from, to: expected.to, kind: mode === 'recall' ? 'bad' : 'hint' }]
      : [];

  /** Back to the position after a wrong try, the verdict put away. */
  const tryAgain = () => {
    setFlash(null);
    setGrade(null);
    setTone('idle');
  };

  // Learn reveals the coming move's reason before it's played: that's the lesson. A wrong try's
  // verdict takes its place until the move is played.
  const prompt =
    mode === 'learn' && yourTurn && !grade
      ? { kind: 'yours' as const, title: expected.num, html: expected.note, clip: `p${ply + 1}` }
      : null;

  const youDone = stats.correct;
  // Drill holds the bar at the learner's own last move, so it can't hint at the next one.
  const engine = !engineView
    ? null
    : mode === 'recall'
      ? { hidden: !done }
      : mode === 'drill' && !done
        ? { upTo: plies.findLastIndex((p, i) => i <= ply && mine[i]) }
        : {};
  const clean = stats.wrong === 0 && stats.hints === 0;
  const passes = stepPassed({ mode, ...stats, score: null, partial: !!startAt });
  const back: EndAction = { label: 'Back to course', href: closeHref };
  const redo: EndAction = { label: mode === 'learn' ? 'Learn it again' : mode === 'drill' ? 'Drill it again' : 'Try again', onClick: restart };
  // Learn's way on is the same line from memory straight away: the Drill step, without the arrows.
  const primary: EndAction = done?.rejected
    ? back
    : mode === 'learn' && next
      ? { label: 'Play it back from memory', href: next.href }
      : passes && next
        ? next
        : mode !== 'learn' && !startAt
          ? redo
          : back;
  const lessonEnd = mode === 'drill' && learnt && !startAt && chapter != null;
  const handedOn = done && !again.active && handoff ? handoff(passes) : null;
  const ending: Ending | undefined =
    done && !again.active && !handedOn
      ? {
          eyebrow: line.name,
          title: lessonEnd
            ? `Chapter ${chapter} learned`
            : mode === 'learn'
              ? 'Line learned'
              : mode === 'drill'
                ? clean
                  ? 'Drilled without a slip'
                  : 'Drill done'
                : clean
                  ? 'Test passed'
                  : 'Not clean yet',
          note:
            mode === 'learn'
              ? 'Every move explained. Now play it back without the arrows.'
              : lessonEnd
                ? `${clean ? 'Drilled without a slip. ' : ''}Its moves are in your Recall deck now, and come back before you forget them.`
                : startAt
                  ? 'Started partway, so this run counts as practice.'
                  : mode === 'recall' && !clean
                    ? 'One clean run from memory passes the test.'
                    : null,
          status: done.passed === null ? 'saving' : done.queued ? 'queued' : done.rejected ? 'rejected' : 'saved',
          stats:
            mode === 'learn'
              ? [{ value: String(stats.correct), label: stats.correct === 1 ? 'move learned' : 'moves learned' }]
              : [{ value: `${[...positions.current.values()].filter(Boolean).length}/${positions.current.size}`, label: 'first try' }],
          cheer: done.passed !== false && (mode === 'learn' || clean) ? 'good' : 'mixed',
          moment: moment.state,
          primary,
          secondary: done.rejected ? undefined : primary === back ? (startAt ? redo : undefined) : primary === redo || clean || mode === 'learn' ? back : redo,
        }
      : undefined;
  const footer = handedOn ? (
    <HandoffFoot handoff={handedOn} />
  ) : done ? null : (
    <>
      <div className="foot__text">
        <strong>
          {tone === 'good'
            ? pick(['Nice!', 'Correct!', 'Good move!', 'That’s it!'], ply)
            : grade
              ? GRADE_LABEL[grade]
              : yourTurn
                ? 'Your move'
                : `${opponent} to move…`}
        </strong>
        <span>
          {yourTurn
            ? mode === 'learn'
              ? grade
                ? `Follow the arrow: ${expected.num}`
                : `Play ${expected.num}`
              : showAnswer
                ? `Follow the arrow: ${expected.num}`
                : grade
                  ? 'Have another look.'
                  : mode === 'drill'
                    ? 'What does the course play here?'
                    : 'From memory.'
            : `${youDone} of ${asked} moves`}
        </span>
      </div>
      {canSkip || mode === 'drill' || (grade && grade !== 'correct' && mode !== 'learn') ? (
        <div className="foot__actions">
          {canSkip ? (
            <button type="button" className="btn btn--secondary" onClick={skip}>
              Skip to move {plies[shared!.plies + 1]?.num.split('.')[0]}
            </button>
          ) : null}
          {mode === 'drill' ? (
            <button type="button" className="btn btn--ghost" onClick={hint} disabled={!yourTurn || hintLevel >= 2}>
              {hintLevel === 1 ? 'Show move' : 'Hint'}
            </button>
          ) : null}
          {grade && grade !== 'correct' && mode !== 'learn' ? (
            <button type="button" className="btn btn--primary" onClick={tryAgain}>
              Try again
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );

  return (
    <SessionFrame
      onFlip={flip}
      closeHref={closeHref}
      title={title}
      progress={asked ? youDone / asked : 0}
      counter={`${youDone}/${asked}`}
      combo={mode === 'learn' ? undefined : combo.count}
      // A run that hands on isn't the end of the session: the news it earned waits for the real end.
      tone={again.active ? again.tone : handedOn ? (passes ? 'good' : 'bad') : tone}
      grade={done ? null : grade}
      end={ending}
      board={
        <SessionBoard
          review={review}
          orientation={orientation}
          movable={yourTurn && !done ? side : null}
          onMove={onMove}
          arrows={arrows}
          flash={flash}
          coordinates={coordinates}
          engine={engine}
          {...again.board}
        />
      }
      side={
        <>
          {voice ? <CoachVoice voice={voice} /> : null}
          <Coach msgs={msgs} voice={voice} prompt={prompt} />
          <MoveTape review={review} marks={engineView} />
        </>
      }
      footer={again.active ? again.footer : footer}
    />
  );
}

export function squareIndex(sq: string) {
  return (8 - Number(sq[1])) * 8 + 'abcdefgh'.indexOf(sq[0]);
}

function pick<T>(items: T[], seed: number) {
  return items[seed % items.length];
}

export function HandoffFoot({ handoff }: { handoff: Handoff }) {
  usePrimaryKey(handoff.onGo);
  return (
    <>
      <div className="foot__text">
        <strong>{handoff.title}</strong>
        <span>{handoff.text}</span>
      </div>
      <button type="button" className="btn btn--primary" onClick={handoff.onGo}>
        {handoff.label}
      </button>
    </>
  );
}
