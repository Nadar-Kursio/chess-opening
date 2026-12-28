'use client';

import { useCallback, useState } from 'react';
import { Flame } from '@/components/ui/icons';

/* The combo: moves found on the first try in a row. A right first try adds one; a miss, a hint or a
   move shown starts it again. `best` is the longest run of the session, for its end screen. */

export interface ComboCount {
  now: number;
  best: number;
}

export function useCombo() {
  const [count, setCount] = useState<ComboCount>({ now: 0, best: 0 });
  const hit = useCallback(() => setCount((c) => ({ now: c.now + 1, best: Math.max(c.best, c.now + 1) })), []);
  const miss = useCallback(() => setCount((c) => (c.now ? { ...c, now: 0 } : c)), []);
  return { count, hit, miss };
}

/** 5, 10, 20, 30…: the runs that earn a pulse. */
export const isMilestone = (n: number) => n === 5 || (n >= 10 && n % 10 === 0);

export function ComboMeter({ now }: { now: number }) {
  const heat = now >= 10 ? 'blazing' : now >= 5 ? 'hot' : now > 0 ? 'on' : 'off';
  return (
    <span className={`combo-meter combo-meter--${heat}`} role="img" aria-label={`${now} right in a row`}>
      {isMilestone(now) ? <span key={`pulse${now}`} className="combo-meter__pulse" aria-hidden="true" /> : null}
      <Flame size={18} />
      <b key={now} className="combo-meter__n">
        {now}
      </b>
      <span className="combo-meter__label">in a row</span>
    </span>
  );
}
