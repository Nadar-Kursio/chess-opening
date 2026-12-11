import { Check } from './icons';
import type { DayProgress } from '@/lib/today';
import '@/app/daily.css';

/** Today's plan as a ring, the day's goal: a share for each item ticked, and a tick once it is clear. */
export default function DayRing({ progress }: { progress: DayProgress }) {
  const { ticked, total, isClear } = progress;
  return (
    <span className={`day-ring${isClear ? ' day-ring--clear' : ''}`} aria-hidden="true">
      {isClear ? (
        <Check size={26} />
      ) : (
        <>
          <svg viewBox="0 0 48 48">
            <circle cx="24" cy="24" r="21" className="day-ring__track" />
            {ticked ? (
              <circle cx="24" cy="24" r="21" pathLength={100} className="day-ring__fill" strokeDasharray={`${(ticked / total) * 100} 100`} transform="rotate(-90 24 24)" />
            ) : null}
          </svg>
          <b>
            {ticked}/{total}
          </b>
        </>
      )}
    </span>
  );
}
