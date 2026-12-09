import Link from 'next/link';
import type { ReactNode } from 'react';
import '@/app/stats.css';
import '@/app/admin.css';

/* Small pieces every admin page shares. Server components: nothing here needs the browser. */

export const pct = (share: number) => `${Math.round(share * 100)}%`;

/** A day or a moment as the admin pages print it, always in UTC. */
export function fmtDate(at: string | Date, withTime = false) {
  const d = typeof at === 'string' ? new Date(`${at}T12:00:00Z`) : at;
  return d.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
    timeZone: 'UTC',
  });
}

export function Tile({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="stat-tile">
      <span className="stat-tile__label">{label}</span>
      <b className="stat-tile__value">{value}</b>
      {note ? <span className="stat-tile__note">{note}</span> : null}
    </div>
  );
}

/** Whether the page counts QA accounts, and the link that flips it, keeping the page's other choices. */
export function QaToggle({ path, withQa, params = {} }: { path: string; withQa: boolean; params?: Record<string, string> }) {
  const next = new URLSearchParams(params);
  if (!withQa) next.set('qa', '1');
  const query = next.toString();
  return (
    <Link href={query ? `${path}?${query}` : path} className="btn btn--secondary btn--sm">
      {withQa ? 'Leave out QA accounts' : 'Include QA accounts'}
    </Link>
  );
}

export function Section({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="admin-section" aria-label={title}>
      <div className="admin-section__head">
        <h2>{title}</h2>
        {note ? <span className="muted small">{note}</span> : null}
      </div>
      {children}
    </section>
  );
}
