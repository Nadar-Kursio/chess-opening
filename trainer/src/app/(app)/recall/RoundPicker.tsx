'use client';

import { useState, useTransition } from 'react';
import { setRecallRound } from '@/app/actions';
import { ROUND_SIZES, type RoundSize } from '@/lib/recall';
import { roundChoice } from '@/lib/today';

/**
 * The daily round size. On the Recall page it saves straight away and the page reloads with the new
 * round; a settings form that saves everything at once passes `onPick` instead.
 */
export default function RoundPicker({ initial, onPick }: { initial: RoundSize; onPick?: (size: RoundSize) => void }) {
  const [size, setSize] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <div className="round-size" role="group" aria-label="Daily round">
      {onPick ? null : (
        <span className="round-size__title" aria-hidden="true">
          Daily round
        </span>
      )}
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
                if (onPick) onPick(n);
                else start(() => setRecallRound(n));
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
