'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { BoardArrow, BoardFlash } from '@/components/Board';
import { colourName, otherTurn, type TreeEdge } from '@/lib/course';
import { GRADE_LABEL, evalText, gradeOf, verdictOf, verdictWords, type Grade } from '@/lib/engineView';
import { saveGrade, saveSession } from '@/lib/outbox';
import { usePacked } from '@/lib/usePacked';
import '@/app/loader.css';
import { play, type SoundSet } from '@/lib/sound';
import { LIVES, answerTo, leaving, pickOpponent, pickReply, shareOf, type EngineAnswer, type Leave, type Opponent, type SparBook } from '@/lib/spar';
import type { Colour, Ply } from '@/lib/types';
import { useCombo } from './Combo';
import { Coach, SessionFrame, useMessages, usePrimaryKey, type Msg, type Tone } from './Frame';
import { squareIndex } from './LineSession';
import { SessionBoard, useMoveReview, type BoardStep } from './SessionBoard';
import { useFlip } from './useFlip';
import { Face, Hearts } from './SparParts';

/* Sparring: the course against a club opponent. The opponent draws each move from what club
   players really play there, so the learner meets the common lines most and finds out where their
   prep runs out. A wrong move costs a life; the game ends when the course does, when the opponent
   plays something it has no answer to (then the engine's reply, searched at build time, is shown
   apart from the course), or when the lives run out. Every first answer is graded
   into Recall, and the game is saved as a session so it counts toward the day. */

interface Props {
  openingId: string;
  course: string;
  side: Colour;
  book: SparBook;
  opponent: Opponent;
  best: number;
  closeHref: string;
  sound: SoundSet;
  coordinates: boolean;
  engineView?: boolean;
  /** Traps this course can set from the learner's chair, by the position their bait reaches. */
  traps?: { id: string; name: string; taken: string; num: string }[];
}

interface Played {
  num: string;
  share: number | null;
  forced?: boolean;
}

type Outcome =
  | { kind: 'book' }
  | { kind: 'left'; leave: Leave; share: number | null; answer: EngineAnswer | null }
  | { kind: 'lives'; at: string; answer: TreeEdge };

const SEV_WORD = { playable: 'A sideline the course knows', inaccuracy: 'An inaccuracy', blunder: 'A blunder' } as const;
const THINK_MS = [550, 1200];

/** Sparring, once the course's book has arrived from /api/spar/[id] (it is too big to write into the page). */
export default function SparSession({ src, ...props }: Omit<Props, 'book'> & { src: string }) {
  const { data, error, retry } = usePacked<SparBook>(src);
  if (error) {
    return (
      <main className="card loading-note loading-note--session" role="status">
        <p>{error === 'slow' ? 'The game is taking too long to load.' : 'The game didn’t load.'}</p>
        <div className="loading-note__actions">
          <Link className="btn btn--ghost" href={props.closeHref}>
            Back
          </Link>
          <button type="button" className="btn btn--primary" onClick={retry}>
            Try again
          </button>
        </div>
      </main>
    );
  }
  if (!data) {
    return (
      <main className="card loading-note loading-note--session" role="status">
        <p className="muted">Setting up the board…</p>
      </main>
    );
  }
  return <SparGame {...props} book={data} />;
}

function SparGame({ openingId, course, side, book, opponent: first, best: startBest, closeHref, sound, coordinates, engineView = false, traps = [] }: Props) {
  const { tree, choices } = book;
  const make = useMessages();
  const you = tree.side;
  const { orientation, flip } = useFlip(you);
  const [opponent, setOpponent] = useState(first);
  const [path, setPath] = useState([{ key: tree.root, san: '' }]);
  const [left, setLeft] = useState<Leave | null>(null);
  const [lives, setLives] = useState(LIVES);
  const [depth, setDepth] = useState(0);
  const [played, setPlayed] = useState<Played[]>([]);
  const [wrongHere, setWrongHere] = useState(0);
  const [hintLevel, setHintLevel] = useState(0);
  const [tone, setTone] = useState<Tone>('idle');
  const [flash, setFlash] = useState<BoardFlash | null>(null);
  const [grade, setGrade] = useState<Grade | null>(null);
  const combo = useCombo();
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [best, setBest] = useState(startBest);
  const [isNewBest, setIsNewBest] = useState(false);
  const [tally, setTally] = useState({ correct: 0, wrong: 0, hints: 0 });
  const [msgs, setMsgs] = useState<Msg[]>(() => [make(intro(first, course, you, book.elo))]);
  const asked = useRef({ key: '', at: 0, graded: false });
  // Every position the game reached, the leaving move's included: the server looks for traps in it.
  const trail = useRef([tree.root]);

  const key = path[path.length - 1].key;
  const node = tree.nodes[key];
  const over = !!outcome;
  const yourTurn = !over && node.toMove === you && node.moves.length > 0;
  const say = (m: Omit<Msg, 'id'>) => setMsgs((list) => [...list, make(m)]);

  const steps: BoardStep[] = path.map((step) => ({ ...tree.nodes[step.key], san: step.san, turn: otherTurn(tree.nodes[step.key].toMove) }));
  const leftAnswer = left ? answerTo(book, left, you) : null;
  if (left) {
    steps.push({
      fen: left.fen,
      from: left.from,
      to: left.to,
      san: left.san,
      num: left.num,
      turn: otherTurn(you),
      check: left.check,
      ev: leftAnswer?.ev,
      mate: leftAnswer?.mate,
    });
  }
  const review = useMoveReview(steps);

  const finish = (end: Outcome, t: typeof tally, reached: number) => {
    setOutcome(end);
    setTone(end.kind === 'lives' ? 'bad' : 'done');
    play(end.kind === 'lives' ? 'bad' : 'done', sound);
    if (reached > best) {
      setBest(reached);
      setIsNewBest(true);
    }
    store(t, reached);
  };

  const store = (t: typeof tally, reached: number) => {
    if (t.correct + t.wrong === 0) return;
    saveSession({ openingId, lineSlug: null, mode: 'spar', ...t, score: null, positions: [], spar: { side, depth: reached, keys: trail.current } });
  };

  // A game left half way still counts the moves found in it, whether by the close button or the tab.
  const unfinished = useRef<(() => void) | null>(null);
  useEffect(() => {
    unfinished.current = over ? null : () => store(tally, depth);
  });
  useEffect(() => {
    const bail = () => {
      unfinished.current?.();
      unfinished.current = null;
    };
    window.addEventListener('pagehide', bail);
    return () => {
      window.removeEventListener('pagehide', bail);
      bail();
    };
  }, []);

  // The opponent's turn plays itself, after a moment to think.
  useEffect(() => {
    if (over || node.toMove === you) return;
    const choice = choices[key];
    if (!choice || (!choice.replies.length && !choice.out.length)) {
      finish({ kind: 'book' }, tally, depth);
      return;
    }
    const wait = THINK_MS[0] + Math.random() * (THINK_MS[1] - THINK_MS[0]);
    const t = setTimeout(() => {
      const drawn = pickReply(choice, Math.random);
      const move = drawn.kind === 'on' ? drawn.reply : leaving(tree, key, drawn.move);
      const share = choice.forced || choice.thin ? null : shareOf(move, choice);
      play(node.fen[squareIndex(move.to)] !== '.' ? 'capture' : 'move', sound);
      setFlash(null);
      setGrade(null);
      setTone('idle');
      setPlayed((list) => [...list, { num: move.num, share, forced: choice.forced }]);
      const sprung = traps.find((t) => t.taken === ('fen' in move ? move.fen + you : move.next));
      const bait = () => {
        if (sprung) say({ kind: 'info', title: 'They took the bait', text: `${move.num} walks into ${sprung.name}. It goes into your trap collection.` });
      };
      if ('fen' in move) {
        trail.current = [...trail.current, move.fen + you];
        setLeft(move);
        say({
          kind: 'theirs',
          title: `${opponent.name} plays ${move.num}`,
          text: `${share !== null ? `${share}% of club players choose it here. ` : ''}That’s the end of your prep.`,
        });
        bait();
        finish({ kind: 'left', leave: move, share, answer: answerTo(book, move, you) }, tally, depth);
        return;
      }
      trail.current = [...trail.current, move.next];
      setPath((list) => [...list, { key: move.next, san: move.san }]);
      const intoSideline = book.lines[book.study[move.next]]?.sideline && !book.lines[book.study[key]]?.sideline;
      say({
        kind: 'theirs',
        title: `${opponent.name} plays ${move.num}`,
        html: move.sev ? `<b>${SEV_WORD[move.sev]}${move.name ? ` (${move.name})` : ''}.</b>` : undefined,
        text: `${
          choice.forced
            ? 'The opening you came to play.'
            : choice.thin
              ? `Few club games get this far, so ${opponent.name} sticks to the course.`
              : share !== null && share < 5
                ? `A rare one: ${share}% of club games.`
                : `${share}% of club players choose it here.`
        }${intoSideline ? ' Your course covers it as a sideline.' : ''}`,
      });
      bait();
    }, wait);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, over, opponent]);

  useEffect(() => {
    if (yourTurn && asked.current.key !== key) asked.current = { key, at: performance.now(), graded: false };
  }, [yourTurn, key]);

  // Wrong-move verdicts, fetched for every position the learner can reach next while the opponent
  // thinks, and again on the learner's turn if that failed. Not there in time, or not at all, and
  // the coach just says it isn't the course's move.
  const verdicts = useRef<Record<string, Ply['verdicts'] | null>>({});
  useEffect(() => {
    const keys = yourTurn ? [key] : over ? [] : node.moves.map((e) => e.next).concat((choices[key]?.replies ?? []).map((r) => r.next));
    for (const k of keys) {
      if (k in verdicts.current || tree.nodes[k]?.toMove !== you) continue;
      verdicts.current[k] = null;
      fetch(`/api/spar/${openingId}/verdicts?key=${encodeURIComponent(k)}`, { redirect: 'manual' })
        .then((res) => (res.ok ? (res.json() as Promise<Ply['verdicts'] | null>) : Promise.reject(new Error(String(res.status)))))
        .then((scored) => {
          if (scored) verdicts.current[k] = scored;
        })
        .catch(() => {
          delete verdicts.current[k];
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yourTurn, key, over, openingId]);

  /** The first try at a position is the one Recall hears about. */
  const gradeCard = (hit: boolean) => {
    if (asked.current.key !== key || asked.current.graded) return;
    asked.current.graded = true;
    saveGrade({ openingId, key, hit, ms: Math.round(performance.now() - asked.current.at) });
  };

  const expected = node.moves.reduce<TreeEdge | null>((b, e) => (!b || e.w > b.w ? e : b), null);

  const onMove = (from: string, to: string) => {
    if (!yourTurn || !expected) return;
    const hit = node.moves.find((e) => e.from === from && e.to === to);
    if (hit) {
      gradeCard(wrongHere === 0 && hintLevel === 0);
      const t = { ...tally, correct: tally.correct + 1 };
      const reached = depth + 1;
      setTally(t);
      setDepth(reached);
      play(node.fen[squareIndex(to)] !== '.' ? 'capture' : 'move', sound);
      play('good', sound);
      if (wrongHere === 0 && hintLevel === 0) combo.hit();
      setFlash({ sq: to, from, kind: 'good' });
      setGrade('correct');
      setTone('good');
      setWrongHere(0);
      setHintLevel(0);
      trail.current = [...trail.current, hit.next];
      setPath((list) => [...list, { key: hit.next, san: hit.san }]);
      say({ kind: 'yours', title: `${hit.num} ✓`, html: tree.nodes[hit.next].note });
      if (!tree.nodes[hit.next].moves.length) finish({ kind: 'book' }, t, reached);
      return;
    }

    gradeCard(false);
    const verdict = verdictOf({ verdicts: node.verdicts ?? verdicts.current[key] ?? undefined }, from, to);
    const words = verdict && verdictWords(verdict, { ...node, verdicts: node.verdicts ?? verdicts.current[key] ?? undefined }, expected.num, { from: expected.from, to: expected.to });
    const fine = verdict?.sev === 'good';
    const lost = fine ? 0 : 1;
    const remaining = lives - lost;
    const t = wrongHere === 0 ? { ...tally, wrong: tally.wrong + 1 } : tally;
    setTally(t);
    setLives(remaining);
    setWrongHere((n) => n + 1);
    play('bad', sound);
    combo.miss();
    setFlash({ sq: to, from, kind: fine ? 'fine' : 'bad', verdict, bounce: true });
    setGrade(gradeOf(verdict));
    if (remaining === 0) {
      say({ kind: 'oops', title: words?.title ?? 'Out of lives', text: `${words ? `${words.text} ` : ''}The course plays ${expected.num} here.` });
      finish({ kind: 'lives', at: key, answer: expected }, t, depth);
      return;
    }
    setTone(fine ? 'info' : 'bad');
    say({
      kind: fine ? 'info' : 'oops',
      title: words?.title ?? 'Not the course’s move',
      text: `${words ? `${words.text} ` : ''}${fine ? 'No life lost. ' : `${remaining} ${remaining === 1 ? 'life' : 'lives'} left. `}Try again, or take a hint.`,
    });
  };

  const hint = () => {
    if (!yourTurn || !expected || hintLevel >= 2) return;
    if (hintLevel === 0) {
      setTally((t) => ({ ...t, hints: t.hints + 1 }));
      combo.miss();
      setFlash({ sq: expected.from, kind: 'hint' });
      say({ kind: 'hint', text: 'This piece moves. Where to?' });
    } else {
      say({ kind: 'hint', text: 'The arrow shows the course’s move.' });
    }
    setHintLevel(hintLevel + 1);
  };

  const again = () => {
    const next = pickOpponent(Math.random, opponent.id);
    setOpponent(next);
    setPath([{ key: tree.root, san: '' }]);
    trail.current = [tree.root];
    setLeft(null);
    setLives(LIVES);
    setDepth(0);
    setPlayed([]);
    setWrongHere(0);
    setHintLevel(0);
    setTone('idle');
    setGrade(null);
    setFlash(null);
    setOutcome(null);
    setIsNewBest(false);
    setTally({ correct: 0, wrong: 0, hints: 0 });
    asked.current = { key: '', at: 0, graded: false };
    setMsgs([make(intro(next, course, you, book.elo))]);
  };

  usePrimaryKey(over ? again : null);

  const answerArrow = outcome?.kind === 'lives' ? outcome.answer : yourTurn && hintLevel >= 2 ? expected : null;
  const engineArrow = outcome?.kind === 'left' ? outcome.answer : null;
  const arrows: BoardArrow[] = answerArrow
    ? [{ from: answerArrow.from, to: answerArrow.to, kind: 'hint' }]
    : engineArrow
      ? [{ from: engineArrow.from, to: engineArrow.to, kind: 'engine' }]
      : [];
  const canHint = yourTurn && wrongHere > 0 && hintLevel < 2;

  return (
    <SessionFrame
      onFlip={flip}
      closeHref={closeHref}
      title={`Sparring · ${course}`}
      progress={over ? 1 : Math.min(0.95, depth / book.longest)}
      counter={`${depth} in book`}
      combo={combo.count}
      tone={tone}
      grade={over ? null : grade}
      cheer={outcome ? (outcome.kind === 'lives' ? 'mixed' : 'good') : undefined}
      celebrate={isNewBest && startBest > 0}
      board={
        <SessionBoard
          review={review}
          orientation={orientation}
          movable={yourTurn ? you : null}
          onMove={onMove}
          arrows={arrows}
          flash={flash}
          coordinates={coordinates}
          engine={
            engineView
              ? over
                ? { upTo: leftAnswer ? path.length : path.length - 1 }
                : { upTo: path.findLastIndex((step) => tree.nodes[step.key].toMove !== you && step.san !== '') }
              : null
          }
        />
      }
      side={
        <>
          <div className="spar-rival">
            <Face id={opponent.id} />
            <div className="spar-rival__who">
              <b>{opponent.name}</b>
              <span>
                Club · {book.elo[0]}–{book.elo[1]}
              </span>
            </div>
            <span className={`spar-rival__state${!over && !yourTurn ? ' spar-rival__state--thinking' : ''}`} role="status">
              {over ? '' : yourTurn ? 'Your move' : 'Thinking'}
            </span>
            <Hearts lives={lives} />
          </div>
          {outcome ? (
            <Recap
              outcome={outcome}
              opponent={opponent}
              book={book}
              openingId={openingId}
              depth={depth}
              best={best}
              isNewBest={isNewBest}
              lives={lives}
              played={played}
              lastKey={key}
            />
          ) : (
            <Coach
              msgs={msgs}
              pill={
                grade
                  ? { tone: grade, label: GRADE_LABEL[grade] }
                  : yourTurn
                    ? { tone: 'turn', label: 'Your move' }
                    : { tone: 'wait', label: `${opponent.name} is thinking` }
              }
            />
          )}
        </>
      }
      footer={
        over ? (
          <>
            <div className="foot__text">
              <strong>{outcome.kind === 'book' ? 'Book complete' : outcome.kind === 'left' ? 'End of your prep' : 'Out of lives'}</strong>
              <span>
                {depth} {depth === 1 ? 'move' : 'moves'} in book{isNewBest ? ' · new personal best' : best ? ` · best ${best}` : ''}
              </span>
            </div>
            <div className="foot__actions">
              <Link className="btn btn--ghost" href={closeHref}>
                Courses
              </Link>
              <button type="button" className="btn btn--primary" onClick={again}>
                Play again
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="foot__text">
              <strong>
                {tone === 'good' ? 'In book' : grade ? GRADE_LABEL[grade] : yourTurn ? 'Your move' : `${opponent.name} is thinking`}
              </strong>
              <span>
                {depth} in book · {lives} {lives === 1 ? 'life' : 'lives'} left
              </span>
            </div>
            {canHint ? (
              <div className="foot__actions">
                <button type="button" className="btn btn--ghost" onClick={hint}>
                  {hintLevel === 1 ? 'Show move' : 'Hint'}
                </button>
              </div>
            ) : null}
          </>
        )
      }
    />
  );
}

function intro(o: Opponent, course: string, you: 'w' | 'b', elo: [number, number]): Omit<Msg, 'id'> {
  return {
    kind: 'intro',
    title: `${o.name} wants a game`,
    text: `${o.blurb} You play ${colourName(you)} in the ${course}. ${o.name} picks moves the way Lichess players rated ${elo[0]} to ${elo[1]} do. Three lives: stay in book as long as you can.`,
  };
}

/** How the game went, and where to go from here. */
function Recap({
  outcome,
  opponent,
  book,
  openingId,
  depth,
  best,
  isNewBest,
  lives,
  played,
  lastKey,
}: {
  outcome: Outcome;
  opponent: Opponent;
  book: SparBook;
  openingId: string;
  depth: number;
  best: number;
  isNewBest: boolean;
  lives: number;
  played: Played[];
  lastKey: string;
}) {
  const at = outcome.kind === 'lives' ? outcome.at : lastKey;
  const line = book.lines[book.study[at]];
  const counted = played.filter((p) => p.share !== null);
  const path = counted.reduce((p, m) => (p * m.share!) / 100, 1);

  const head =
    outcome.kind === 'book'
      ? { title: 'Book complete!', text: `You played every move the course has here, and ${opponent.name} never got you out of it.` }
      : outcome.kind === 'left'
        ? {
            title: 'End of your prep',
            text: `${opponent.name} played ${outcome.leave.num}${
              outcome.share !== null ? `, a move ${outcome.share}% of club players choose here` : ', a rare one at club level'
            }. ${outcome.leave.known ? 'The course mentions it but doesn’t teach an answer yet.' : 'The course doesn’t go this way yet.'}`,
          }
        : { title: 'Out of lives', text: `The course plays ${outcome.answer.num} here. The arrow shows it.` };

  const study = line
    ? outcome.kind === 'lives'
      ? { href: `/openings/${openingId}/${line.slug}/drill`, label: `Drill ${line.name}`, why: 'The chapter with the move you missed.' }
      : line.sideline
        ? { href: `/openings/${openingId}/${line.slug}/learn`, label: `Learn ${line.name}`, why: 'The sideline this game went down. Its lesson shows the ideas.' }
        : line.deviation
          ? { href: `/openings/${openingId}/${line.slug}/quiz`, label: `Quiz ${line.name}`, why: 'The game went down one of this chapter’s side roads. Its quiz asks them.' }
        : outcome.kind === 'book'
          ? { href: `/openings/${openingId}/${line.slug}/recall`, label: `Test ${line.name}`, why: 'You know it over the board. Now from memory, start to finish.' }
          : { href: `/openings/${openingId}/${line.slug}/drill`, label: `Drill ${line.name}`, why: 'The chapter this game followed, up to where the course ends.' }
    : null;

  return (
    <section className={`spar-recap spar-recap--${outcome.kind}`} aria-label="How the game went">
      <div className="spar-recap__head">
        <h2>{head.title}</h2>
        <p>{head.text}</p>
      </div>
      <div className="recap__tiles">
        <div className="recap__tile recap__tile--green">
          <b>{depth}</b>
          <span>moves in book</span>
        </div>
        <div className={`recap__tile recap__tile--gold${isNewBest ? ' spar-recap__best' : ''}`}>
          <b>{best}</b>
          <span>{isNewBest ? 'new best!' : 'personal best'}</span>
        </div>
        <div className="recap__tile recap__tile--purple">
          <b>{lives}</b>
          <span>{lives === 1 ? 'life left' : 'lives left'}</span>
        </div>
      </div>
      {outcome.kind === 'left' && outcome.answer ? <EngineReply answer={outcome.answer} /> : null}
      {study ? (
        <Link className="spar-next" href={study.href}>
          <span className="eyebrow">Study next</span>
          <b>{study.label}</b>
          <span className="muted small">{study.why}</span>
        </Link>
      ) : null}
      {counted.length ? (
        <div className="spar-recap__path">
          <h3>What {opponent.name} played</h3>
          <ol className="spar-moves">
            {played.map((p, i) => (
              <li key={i} className={p.share === null ? 'spar-move spar-move--plain' : p.share < 10 ? 'spar-move spar-move--rare' : 'spar-move'}>
                <b>{p.num}</b>
                {p.share !== null ? <span>{p.share}%</span> : null}
              </li>
            ))}
          </ol>
          <p className="muted small">
            {path < 0.1 ? `About 1 in ${Math.round(1 / path).toLocaleString('en-GB')}` : `${Math.round(path * 100)}%`} of club games
            follow every one of those choices.
          </p>
        </div>
      ) : null}
    </section>
  );
}

/** Stockfish's reply where the course ran out, kept visibly apart from what the course teaches. */
function EngineReply({ answer }: { answer: EngineAnswer }) {
  return (
    <div className="spar-engine" role="note" aria-label="The engine’s choice">
      <span className="eyebrow">The engine’s choice</span>
      <div className="spar-engine__move">
        <b>{answer.num}</b>
        <span className="spar-engine__eval">{evalText(answer)}</span>
      </div>
      <p className="spar-engine__line">{answer.line}</p>
      <p className="muted small">Stockfish’s best move here, worked out ahead of time, scored from White’s side. It’s a pointer, not part of the course.</p>
    </div>
  );
}
