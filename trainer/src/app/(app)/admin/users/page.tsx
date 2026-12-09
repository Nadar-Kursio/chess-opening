import Link from 'next/link';
import AdminNav from '@/components/admin/AdminNav';
import { QaToggle, fmtDate, pct } from '@/components/admin/parts';
import PageHead from '@/components/ui/PageHead';
import { requireAdmin } from '@/lib/admin/access';
import { activity, learners } from '@/lib/admin/data';
import { LIFECYCLE_LABEL, activeByDay, currentStreak, lifecycle, type Lifecycle } from '@/lib/admin/metrics';
import { dayIn } from '@/lib/progress';
import { shiftDay } from '@/lib/stats';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Users · Admin', robots: { index: false } };

/** Days of activity read for streaks: a streak longer than this shows as this. */
const STREAK_DAYS = 366;

const SORTS = {
  active: { label: 'Last active', by: (r: Row) => r.lastActive ?? '' },
  joined: { label: 'Joined', by: (r: Row) => r.joined },
  days: { label: 'Active days (28)', by: (r: Row) => r.days28 },
  moves: { label: 'Moves found', by: (r: Row) => r.movesFound },
  chapters: { label: 'Chapters learned', by: (r: Row) => r.chaptersLearned },
} as const;
type SortKey = keyof typeof SORTS;

type Row = Awaited<ReturnType<typeof learners>>[number] & { state: Lifecycle; days28: number; streak: number };

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');

export default async function AdminUsers({ searchParams }: PageProps<'/admin/users'>) {
  await requireAdmin('/admin/users');
  const params = await searchParams;
  const withQa = one(params.qa) === '1';
  const q = one(params.q).trim().toLowerCase();
  const state = one(params.state) in LIFECYCLE_LABEL ? (one(params.state) as Lifecycle) : null;
  const sort: SortKey = one(params.sort) in SORTS ? (one(params.sort) as SortKey) : 'active';
  const today = dayIn('UTC');
  const [people, rows] = await Promise.all([learners(withQa), activity({ withQa, since: shiftDay(today, 1 - STREAK_DAYS) })]);

  const daysOf = new Map<string, Set<string>>();
  for (const [day, users] of activeByDay(rows)) {
    for (const u of users) {
      let days = daysOf.get(u);
      if (!days) daysOf.set(u, (days = new Set()));
      days.add(day);
    }
  }
  const month = shiftDay(today, -28);
  const all: Row[] = people.map((p) => {
    const days = daysOf.get(p.id) ?? new Set<string>();
    return {
      ...p,
      state: lifecycle(p, today),
      days28: [...days].filter((d) => d > month).length,
      streak: currentStreak(days, today),
    };
  });
  const counts = new Map<Lifecycle, number>();
  for (const r of all) counts.set(r.state, (counts.get(r.state) ?? 0) + 1);
  const shown = all
    .filter((r) => (!state || r.state === state) && (!q || r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q)))
    .sort((a, b) => {
      const x = SORTS[sort].by(a);
      const y = SORTS[sort].by(b);
      return x < y ? 1 : x > y ? -1 : 0;
    });
  const kept = { ...(q ? { q } : {}), ...(state ? { state } : {}), ...(sort !== 'active' ? { sort } : {}) };

  return (
    <main className="pg">
      <PageHead
        title="Users"
        lead={`${all.length} learner${all.length === 1 ? '' : 's'}${withQa ? ', QA accounts included' : ''}. Days are UTC.`}
        actions={<QaToggle path="/admin/users" withQa={withQa} params={kept} />}
      >
        <AdminNav />
      </PageHead>
      <div className="page admin">
        <ul className="admin-states" aria-label="Learners by state">
          {(Object.keys(LIFECYCLE_LABEL) as Lifecycle[]).map((s) => (
            <li key={s}>
              <span className={`admin-state admin-state--${s}`}>{LIFECYCLE_LABEL[s]}</span> {counts.get(s) ?? 0}
            </li>
          ))}
        </ul>

        <form className="admin-filters" action="/admin/users">
          <label className="field">
            <span>Search</span>
            <input type="search" name="q" defaultValue={q} placeholder="Name or email" />
          </label>
          <label className="field">
            <span>State</span>
            <select name="state" defaultValue={state ?? ''}>
              <option value="">Everyone</option>
              {(Object.keys(LIFECYCLE_LABEL) as Lifecycle[]).map((s) => (
                <option key={s} value={s}>
                  {LIFECYCLE_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Sort by</span>
            <select name="sort" defaultValue={sort}>
              {(Object.keys(SORTS) as SortKey[]).map((k) => (
                <option key={k} value={k}>
                  {SORTS[k].label}
                </option>
              ))}
            </select>
          </label>
          {withQa ? <input type="hidden" name="qa" value="1" /> : null}
          <button type="submit" className="btn btn--primary btn--sm">
            Show
          </button>
        </form>

        {shown.length ? (
          <div className="admin-scroll">
            <table className="admin-table admin-users">
              <thead>
                <tr>
                  <th scope="col">Learner</th>
                  <th scope="col">State</th>
                  <th scope="col">Joined</th>
                  <th scope="col">Last active</th>
                  <th scope="col">Active days (28)</th>
                  <th scope="col">Streak</th>
                  <th scope="col">Chapters</th>
                  <th scope="col">Moves found</th>
                  <th scope="col">Recall (28 days)</th>
                  <th scope="col">Games</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id}>
                    <th scope="row">
                      <Link href={`/admin/users/${encodeURIComponent(r.id)}${withQa ? '?qa=1' : ''}`} className="admin-users__who">
                        <b>{r.name}</b>
                        <span>{r.email}</span>
                      </Link>
                      {r.isQa ? <span className="admin-tag">QA</span> : null}
                    </th>
                    <td>
                      <span className={`admin-state admin-state--${r.state}`}>{LIFECYCLE_LABEL[r.state]}</span>
                    </td>
                    <td>{fmtDate(r.joined)}</td>
                    <td>{r.lastActive ? fmtDate(r.lastActive) : ''}</td>
                    <td>{r.days28 || ''}</td>
                    <td>{r.streak || ''}</td>
                    <td>{r.chaptersLearned || ''}</td>
                    <td>{r.movesFound ? r.movesFound.toLocaleString('en-GB') : ''}</td>
                    <td>{r.answered28 ? `${pct(r.remembered28 / r.answered28)} of ${r.answered28}` : ''}</td>
                    <td>{r.hasLinkedGames ? 'Linked' : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">No learner matches.</p>
        )}
        <p className="muted small">
          New: joined in the last 7 days. Active: practised in the last 7. At risk: last practised 8 to 28 days ago. Lapsed: longer ago.
        </p>
      </div>
    </main>
  );
}
