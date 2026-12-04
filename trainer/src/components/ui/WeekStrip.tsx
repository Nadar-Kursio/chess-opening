import { Flame } from './icons';
import type { Pulse } from '@/lib/progress';

/** The last seven days as dots, flamed where the learner practised. */
export default function WeekStrip({ week, size = 14, className = '' }: { week: Pulse['week']; size?: number; className?: string }) {
  return (
    <span className={`week ${className}`.trim()} aria-label="This week">
      {week.map((d) => (
        <span key={d.day} className={`week__day${d.practised ? ' week__day--on' : ''}${d.today ? ' week__day--today' : ''}`} title={d.day}>
          <span className="week__dot">{d.practised ? <Flame size={size} /> : null}</span>
          {d.label}
        </span>
      ))}
    </span>
  );
}
