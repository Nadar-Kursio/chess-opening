import { activityLines, type DayActivity } from '@/lib/stats';

/** One day's activity, a row per kind with its colour key; shared by the profile and the stats page. */
export default function ActivityList({ activity, empty }: { activity: DayActivity; empty: string }) {
  const lines = activityLines(activity);
  if (!lines.length) return <p className="muted activity-empty">{empty}</p>;
  return (
    <ul className="activity">
      {lines.map((l) => (
        <li key={l.id} className="activity__row">
          <span className={`activity__swatch activity__swatch--${l.id}`} aria-hidden="true" />
          <b>{l.label}</b>
          <span className="activity__detail">{l.detail}</span>
          <span className="activity__moves muted small">
            {l.moves} move{l.moves === 1 ? '' : 's'}
          </span>
        </li>
      ))}
    </ul>
  );
}
