'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from '@/components/ui/icons';
import { emptyActivity, shiftDay, type DayActivity } from '@/lib/stats';
import ActivityList from './ActivityList';

/* The stats page's chosen day: the columns and the year calendar pick it, the day card shows it. */

interface Picker {
  day: string;
  pick: (day: string, reveal?: boolean) => void;
  card: React.RefObject<HTMLElement | null>;
}

const PickerContext = createContext<Picker | null>(null);

export function DayProvider({ today, children }: { today: string; children: ReactNode }) {
  const [day, setDay] = useState(today);
  const card = useRef<HTMLElement>(null);
  const pick = useCallback((next: string, reveal = false) => {
    setDay(next);
    if (reveal) card.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, []);
  const value = useMemo(() => ({ day, pick, card }), [day, pick]);
  return <PickerContext.Provider value={value}>{children}</PickerContext.Provider>;
}

export function usePicked() {
  const picker = useContext(PickerContext);
  if (!picker) throw new Error('usePicked needs a DayProvider');
  return picker;
}

/** The day's name, with the year only when it isn't this one. */
function dayTitle(day: string, today: string) {
  if (day === today) return 'Today';
  return new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: day.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
    timeZone: 'UTC',
  });
}

/** What the learner did on the chosen day, stepping a day at a time between `first` and `today`. */
export function DayCard({ activity, first, today }: { activity: DayActivity[]; first: string; today: string }) {
  const { day, pick, card } = usePicked();
  const byDay = useMemo(() => new Map(activity.map((a) => [a.day, a])), [activity]);
  const shown = byDay.get(day) ?? emptyActivity(day);
  const total = Object.values(shown.moves).reduce((n, m) => n + m, 0);
  return (
    <section className="card viz-card day-card" id="day" ref={card} aria-label="One day">
      <div className="day-card__head">
        <div className="day-card__nav">
          <button type="button" className="icon-btn" aria-label="The day before" disabled={day <= first} onClick={() => pick(shiftDay(day, -1))}>
            <ChevronLeft size={18} />
          </button>
          <h3 aria-live="polite">{dayTitle(day, today)}</h3>
          <button type="button" className="icon-btn" aria-label="The day after" disabled={day >= today} onClick={() => pick(shiftDay(day, 1))}>
            <ChevronRight size={18} />
          </button>
        </div>
        {total ? (
          <span className="day-card__total muted small">
            {total} move{total === 1 ? '' : 's'} found
          </span>
        ) : null}
      </div>
      <ActivityList activity={shown} empty={day === today ? 'Nothing yet today.' : 'No practice this day.'} />
    </section>
  );
}
