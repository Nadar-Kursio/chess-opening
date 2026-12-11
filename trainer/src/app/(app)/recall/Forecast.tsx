'use client';

import { useState } from 'react';
import { Check } from '@/components/ui/icons';

export interface ForecastDay {
  short: string;
  /** The day inside a sentence: "today", "tomorrow", "on Thursday". */
  phrase: string;
  total: number;
  courses: { name: string; n: number }[];
}

const plural = (n: number) => `${n} move${n === 1 ? '' : 's'}`;

function sentence(d: ForecastDay, size: number | null) {
  if (!d.total) return `Nothing due ${d.phrase}.`;
  const courses = `${plural(d.total)} due ${d.phrase}: ${d.courses.map((c) => `${c.n} ${c.name}`).join(', ')}.`;
  const waits = size === null ? 0 : d.total - size;
  return waits > 0 ? `${courses} A round asks ${size}; ${plural(waits)} wait for the next.` : courses;
}

/**
 * The week ahead, one column a day: each day's round in colour, what waits beyond it in grey. The
 * chosen day spells out which courses its moves come from. `size` is the daily round, null for all.
 */
export default function Forecast({ days, size }: { days: ForecastDay[]; size: number | null }) {
  const [chosen, setChosen] = useState(() => Math.max(0, days.findIndex((d) => d.total)));
  const peak = Math.max(1, ...days.map((d) => d.total));
  return (
    <div className="rh-forecast">
      <div className="rh-forecast__days" role="group" aria-label="Moves due each day this week">
        {days.map((d, i) => (
          <button
            key={i}
            type="button"
            className="rh-forecast__day"
            aria-pressed={chosen === i}
            aria-label={sentence(d, size)}
            onClick={() => setChosen(i)}
          >
            <span className="rh-forecast__n">{d.total ? d.total : i === 0 ? <Check size={14} /> : ''}</span>
            <span className="rh-forecast__slot">
              {d.total ? (
                <span className="rh-forecast__bar" style={{ height: `${(d.total / peak) * 100}%` }}>
                  {size !== null && d.total > size ? <span className="rh-forecast__wait" style={{ height: `${((d.total - size) / d.total) * 100}%` }} /> : null}
                </span>
              ) : null}
            </span>
            <span className="rh-forecast__label">{d.short}</span>
          </button>
        ))}
      </div>
      <p className="rh-forecast__detail" aria-live="polite">
        {sentence(days[chosen], size)}
      </p>
    </div>
  );
}
