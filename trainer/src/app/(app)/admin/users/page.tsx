import Link from 'next/link';
import AdminNav from '@/components/admin/AdminNav';
import { AdminTable, QaToggle, fmtDate, pct } from '@/components/admin/parts';
import PageHead from '@/components/ui/PageHead';
import { isAdmin, requireAdmin } from '@/lib/admin/access';
import { activity, learners, type LearnerRow } from '@/lib/admin/data';
import { LIFECYCLE, MONTH_DAYS, STREAK_DAYS, isLifecycle, learnerStanding, monthStart, type Lifecycle } from '@/lib/admin/metrics';
import { dayIn } from '@/lib/progress';
import { shiftDay } from '@/lib/stats';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Users · Admin', robots: { index: false } };

type Standing = ReturnType<typeof learnerStanding<LearnerRow>>[number];

const SORTS: Record<string, { label: string; by: (r: Standing) => string | number }> = {
  active: { label: 'Last active', by: (r) => r.lastActive ?? '' },
  joined: { label: 'Joined', by: (r) => r.joined },
  days: { label: `Active days (${MONTH_DAYS})`, by: (r) => r.days28 },
  moves: { label: 'Moves found', by: (r) => r.movesFound },
  chapters: { label: 'Chapters learned', by: (r) => r.chaptersLearned },
};

const STATES = Object.keys(LIFECYCLE) as Lifecycle[];
const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');

export default async function AdminUsers({ searchParams }: PageProps<'/admin/users'>) {
  await requireAdmin('/admin/users');
  const params = await searchParams;
  const withQa = one(params.qa) === '1';
  const search = one(params.q).trim();
  const stateParam = one(params.state);
  const state = isLifecycle(stateParam) ? stateParam : null;
  const sort = Object.hasOwn(SORTS, one(params.sort)) ? one(params.sort) : 'active';
  const today = dayIn('UTC');
  const [people, rows] = await Promise.all([learners(monthStart(today), withQa), activity({ withQa, since: shiftDay(today, 1 - STREAK_DAYS) })]);

  const learnerRows = learnerStanding(people, rows, today);
  const stateCounts = new Map<Lifecycle, number>();
  for (const r of learnerRows) stateCounts.set(r.state, (stateCounts.get(r.state) ?? 0) + 1);
  const needle = search.toLowerCase();
  const shown = learnerRows
    .filter((r) => (!state || r.state === state) && (!needle || r.name.toLowerCase().includes(needle) || r.email.toLowerCase().includes(needle)))
    .sort((a, b) => {
      const x = SORTS[sort].by(a);
      const y = SORTS[sort].by(b);
      return x < y ? 1 : x > y ? -1 : 0;
    });
  const keptParams = { ...(search ? { q: search } : {}), ...(state ? { state } : {}), ...(sort !== 'active' ? { sort } : {}) };

  return (
    <main className="pg">
      <PageHead
        title="Users"
        lead={`${learnerRows.length} learner${learnerRows.length === 1 ? '' : 's'}${withQa ? ', QA accounts included' : ''}. Days are UTC.`}
        actions={<QaToggle path="/admin/users" withQa={withQa} params={keptParams} />}
      >
        <AdminNav />
      </PageHead>
      <div className="page admin">
        <ul className="admin-states" aria-label="Learners by state">
          {STATES.map((s) => (
            <li key={s}>
              <span className={`chip admin-state--${s}`}>{LIFECYCLE[s].label}</span> {stateCounts.get(s) ?? 0}
            </li>
          ))}
        </ul>

        <form className="admin-filters" action="/admin/users">
          <label className="field">
            <span>Search</span>
            <input type="search" name="q" defaultValue={search} placeholder="Name or email" />
          </label>
          <label className="field">
            <span>State</span>
            <select name="state" defaultValue={state ?? ''}>
              <option value="">Everyone</option>
              {STATES.map((s) => (
                <option key={s} value={s}>
                  {LIFECYCLE[s].label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Sort by</span>
            <select name="sort" defaultValue={sort}>
              {Object.entries(SORTS).map(([key, s]) => (
                <option key={key} value={key}>
                  {s.label}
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
          <AdminTable head={['Learner', 'State', 'Joined', 'Last active', `Active days (${MONTH_DAYS})`, 'Streak', 'Chapters', 'Moves found', `Recall (${MONTH_DAYS} days)`, 'Games']}>
            {shown.map((r) => (
              <tr key={r.id}>
                <th scope="row">
                  <Link href={`/admin/users/${encodeURIComponent(r.id)}${withQa ? '?qa=1' : ''}`} className="admin-who">
                    <b>
                      {r.name}
                      {isAdmin(r.id) ? <span className="chip admin-tag admin-tag--admin">Admin</span> : null}
                      {r.isQa ? <span className="chip admin-tag">QA</span> : null}
                    </b>
                    <span>{r.email}</span>
                  </Link>
                </th>
                <td>
                  <span className={`chip admin-state--${r.state}`}>{LIFECYCLE[r.state].label}</span>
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
          </AdminTable>
        ) : (
          <p className="muted">No learner matches.</p>
        )}
        <ul className="admin-key muted small">
          {STATES.map((s) => (
            <li key={s}>
              <b>{LIFECYCLE[s].label}</b>: {LIFECYCLE[s].means}.
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
