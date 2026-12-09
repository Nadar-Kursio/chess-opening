import Link from 'next/link';
import type { ReactNode } from 'react';
import { fmtDay } from '@/components/stats/Charts';
import '@/app/stats.css';
import '@/app/admin.css';

/* What every admin page shares. Server components: nothing here needs the browser. */

export const pct = (share: number) => `${Math.round(share * 100)}%`;

/** A day as the admin pages print it, with the year. */
export const fmtDate = (day: string) => fmtDay(day, { day: 'numeric', month: 'short', year: 'numeric' });

/** A moment, in UTC like every admin day. */
export const fmtMoment = (at: Date) =>
  at.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });

/** The UTC day a moment falls on. */
export const utcDay = (at: Date) => at.toISOString().slice(0, 10);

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
    <section className="section" aria-label={title}>
      <div className="section__head">
        <h2 className="section__title">{title}</h2>
        {note ? <span className="muted small">{note}</span> : null}
      </div>
      {children}
    </section>
  );
}

/** A table that scrolls sideways on a narrow screen. Each row's first cell should be a `<th scope="row">`. */
export function AdminTable({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="admin-scroll">
      <table className="admin-table">
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
