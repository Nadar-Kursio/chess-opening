'use client';

import { useEffect, useState } from 'react';
import type { BoardArrow, BoardFlash } from '@/components/Board';
import { play, type SoundSet } from '@/lib/sound';
import type { Ply, Turn } from '@/lib/types';
import type { Msg, Tone } from './Frame';
import { squareIndex } from './LineSession';

/* Misses first: before Drill or Test shows its results, each move the learner missed in the run is
   asked once more, from the position it was missed in. The run is already saved when this starts and
   nothing here is saved, so XP and Recall's grades are exactly what the run sent. */

const NEXT_MS = 700;

export function useAgainRound({
  plies,
  side,
  sound,
  engineView,
  setPly,
  say,
  onDone,
}: {
  plies: Ply[];
  side: Turn;
  sound: SoundSet;
  engineView: boolean;
  /** Puts the session's board on a ply: the round borrows it, and leaves it on the line's end. */
  setPly: (ply: number) => void;
  say: (m: Omit<Msg, 'id'>) => void;
  onDone: () => void;
}) {
  const [queue, setQueue] = useState<number[] | null>(null);
  const [k, setK] = useState(0);
  const [tries, setTries] = useState(0);
  const [solved, setSolved] = useState(false);
  const [flash, setFlash] = useState<BoardFlash | null>(null);
  const [tone, setTone] = useState<Tone>('idle');
  const at = queue?.[k];
  const expected = at === undefined ? null : plies[at + 1];

  const show = (list: number[], i: number) => {
    setK(i);
    setTries(0);
    setSolved(false);
    setFlash(null);
    setTone('idle');
    setPly(list[i]);
  };

  /** `missed`: the plies the learner's missed moves were asked from, in the order they came. */
  const start = (missed: number[]) => {
    setQueue(missed);
    show(missed, 0);
    say({
      kind: 'hint',
      title: 'One more go',
      text: `${missed.length === 1 ? 'The move you missed' : `The ${missed.length} moves you missed`}, once more before your results. This try isn’t graded: the run is already saved.`,
    });
  };

  const finish = () => {
    setQueue(null);
    setFlash(null);
    setPly(plies.length - 1);
    onDone();
  };

  useEffect(() => {
    if (!solved || !queue) return;
    const t = setTimeout(() => (k + 1 < queue.length ? show(queue, k + 1) : finish()), NEXT_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [solved]);

  const onMove = (from: string, to: string) => {
    if (at === undefined || !expected || solved) return;
    const capture = plies[at].fen[squareIndex(to)] !== '.';
    if (from === expected.from && to === expected.to) {
      play(capture ? 'capture' : 'move', sound);
      play('good', sound);
      setFlash({ sq: to, from, kind: 'good' });
      setTone('good');
      setSolved(true);
      setPly(at + 1);
      return;
    }
    play('bad', sound);
    setFlash({ sq: to, from, kind: 'bad', bounce: true });
    setTone('bad');
    setTries((n) => n + 1);
  };

  const arrows: BoardArrow[] = tries && expected?.from && expected.to && !solved ? [{ from: expected.from, to: expected.to, kind: 'hint' }] : [];

  return {
    active: !!queue,
    start,
    tone,
    /** Spread last over the session board's props while the round runs. */
    board: queue
      ? { movable: solved ? null : side, onMove, arrows, flash, engine: engineView ? { upTo: at } : null }
      : {},
    footer: queue ? (
      <>
        <div className="foot__text">
          <strong>{solved ? 'Got it' : tries ? 'Follow the arrow' : 'One more go'}</strong>
          <span>
            {k + 1} of {queue.length} you missed
          </span>
        </div>
        <div className="foot__actions">
          <button type="button" className="btn btn--ghost" onClick={finish}>
            Skip to results
          </button>
        </div>
      </>
    ) : null,
  };
}
