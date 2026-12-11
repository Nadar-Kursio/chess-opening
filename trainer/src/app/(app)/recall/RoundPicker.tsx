'use client';

import { useState, useTransition } from 'react';
import { setRecallRound } from '@/app/actions';
import { ROUND_SIZES, type RoundSize as Size } from '@/lib/recall';
import { roundChoice } from '@/lib/today';

/** The daily round size, picked on the Recall page itself: the page reloads with the new round. */
export default function RoundSize({ initial }: { initial: Size }) {
  const [size, setSize] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <div className="round-size" role="group" aria-labelledby="round-size-title">
      <span id="round-size-title" className="round-size__title">
        Daily round
      </span>
      <div className="round-size__options">
        {ROUND_SIZES.map((n) => {
          const choice = roundChoice(n);
          return (
            <button
              key={String(n)}
              type="button"
              className="round-size__option"
              aria-pressed={size === n}
              disabled={pending}
              onClick={() => {
                setSize(n);
                start(() => setRecallRound(n));
              }}
            >
              <b>{choice.label}</b>
              <span>{choice.note}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
