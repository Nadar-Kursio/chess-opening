import AdminNav from '@/components/admin/AdminNav';
import { Columns } from '@/components/admin/Charts';
import { QaToggle, Section, Tile, fmtDate, pct } from '@/components/admin/parts';
import PageHead from '@/components/ui/PageHead';
import { requireAdmin } from '@/lib/admin/access';
import { activity, learners } from '@/lib/admin/data';
import {
  activeByDay,
  activeIn,
  cohorts,
  dailyActives,
  funnel,
  growthAccounting,
  modeUse,
  powerCurve,
  stickiness,
  weekOf,
  weeklySignups,
} from '@/lib/admin/metrics';
import { dayIn } from '@/lib/progress';
import { shiftDay } from '@/lib/stats';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Admin', robots: { index: false } };

const DAYS_SHOWN = 90;
const WEEKS_SHOWN = 12;
const SIGNUP_WEEKS = 26;
/** Below this many learners a cohort shows its count, not a percentage one person would swing. */
const COHORT_MIN = 10;

export default async function AdminOverview({ searchParams }: PageProps<'/admin'>) {
  await requireAdmin('/admin');
  const withQa = (await searchParams).qa === '1';
  const today = dayIn('UTC');
  // Growth accounting compares each week with the one before, so read a week further back than shown.
  const since = [shiftDay(today, 1 - DAYS_SHOWN), shiftDay(weekOf(today), -7 * WEEKS_SHOWN)].sort()[0];
  const [rows, people] = await Promise.all([activity({ withQa, since }), learners(withQa)]);

  const byDay = activeByDay(rows);
  const dau = byDay.get(today)?.size ?? 0;
  const wau = activeIn(byDay, today, 7).size;
  const wauBefore = activeIn(byDay, shiftDay(today, -7), 7).size;
  const month = activeIn(byDay, today, 28);
  const sticky = stickiness(byDay, today);
  const joinedThisWeek = people.filter((p) => weekOf(p.joined) === weekOf(today)).length;
  const firstActive = new Map(people.filter((p) => p.firstActive).map((p) => [p.id, p.firstActive!]));
  const growth = growthAccounting(rows, firstActive, today, WEEKS_SHOWN);
  const lastWeek = growth.at(-2)!;
  const quick = lastWeek.churned ? (lastWeek.fresh + lastWeek.resurrected) / lastWeek.churned : null;
  const steps = funnel(people);
  const monthRows = rows.filter((r) => r.day > shiftDay(today, -28));
  const modes = modeUse(monthRows);
  const curve = powerCurve(byDay, today);
  const curveTop = Math.max(1, ...curve.map((c) => c.users));
  const cohortRows = cohorts(people, rows, today, WEEKS_SHOWN).reverse();

  return (
    <main className="pg">
      <PageHead
        title="Admin"
        lead={`How ChessLab is growing and how it's used. Days are UTC; a learner is active on a day they practise or answer Recall.${withQa ? ' QA accounts included.' : ''}`}
        actions={<QaToggle path="/admin" withQa={withQa} />}
      >
        <AdminNav />
      </PageHead>
      <div className="page admin">
        <div className="stat-tiles admin-tiles">
          <Tile label="Learners" value={people.length} note={`${joinedThisWeek} joined this week`} />
          <Tile label="Active today" value={dau} note="The UTC day so far" />
          <Tile label="Active in 7 days" value={wau} note={`${wauBefore} the 7 days before`} />
          <Tile label="Active in 28 days" value={month.size} note={people.length ? `${pct(month.size / people.length)} of learners` : null} />
          <Tile label="Stickiness" value={sticky === null ? 'None yet' : pct(sticky)} note="An average day's share of the 28 days' actives" />
          <Tile
            label="Quick ratio"
            value={quick === null ? (lastWeek.fresh + lastWeek.resurrected ? 'No losses' : 'None yet') : quick.toFixed(1)}
            note={`Last week: ${lastWeek.fresh + lastWeek.resurrected} gained for ${lastWeek.churned} lost`}
          />
        </div>

        <div className="admin-pair">
          <Section title="Active learners each day" note={`Last ${DAYS_SHOWN} days`}>
            <Columns points={dailyActives(byDay, today, DAYS_SHOWN)} period="day" noun={['learner', 'Learners']} />
          </Section>
          <Section title="Signups each week" note={`Last ${SIGNUP_WEEKS} weeks`}>
            <Columns points={weeklySignups(people, today, SIGNUP_WEEKS)} period="week" noun={['signup', 'Signups']} />
          </Section>
        </div>

        <Section title="Growth by week" note="Who was active each week, and who stopped">
          <div className="admin-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Week of</th>
                  <th scope="col">Active</th>
                  <th scope="col">New</th>
                  <th scope="col">Stayed</th>
                  <th scope="col">Came back</th>
                  <th scope="col">Stopped</th>
                  <th scope="col">Quick ratio</th>
                </tr>
              </thead>
              <tbody>
                {[...growth].reverse().map((g, i) => (
                  <tr key={g.week}>
                    <th scope="row">
                      {fmtDate(g.week)}
                      {i === 0 ? <span className="muted small"> so far</span> : null}
                    </th>
                    <td>{g.active}</td>
                    <td>{g.fresh}</td>
                    <td>{g.retained}</td>
                    <td>{g.resurrected}</td>
                    <td>{g.churned}</td>
                    <td>{g.churned ? ((g.fresh + g.resurrected) / g.churned).toFixed(1) : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small">
            Quick ratio is learners gained (new and come back) for each one who stopped: above 1 the active base grows.
          </p>
        </Section>

        <Section title="Retention by signup week" note="The share of each week's signups active in each week after">
          <div className="admin-scroll">
            <table className="admin-table admin-cohorts">
              <thead>
                <tr>
                  <th scope="col">Joined</th>
                  <th scope="col">Learners</th>
                  {Array.from({ length: WEEKS_SHOWN }, (_, w) => (
                    <th key={w} scope="col">
                      W{w}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {cohortRows.map((c) => (
                  <tr key={c.week}>
                    <th scope="row">{fmtDate(c.week)}</th>
                    <td>{c.size}</td>
                    {Array.from({ length: WEEKS_SHOWN }, (_, w) => {
                      const share = c.weeks[w];
                      if (share === undefined || !c.size) return <td key={w} />;
                      const active = Math.round(share * c.size);
                      return (
                        <td
                          key={w}
                          className={`admin-cohorts__cell${w === c.weeks.length - 1 ? ' admin-cohorts__cell--now' : ''}`}
                          style={{ '--share': share } as React.CSSProperties}
                          title={`${active} of ${c.size}`}
                        >
                          {c.size < COHORT_MIN ? `${active}/${c.size}` : pct(share)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small">
            W0 is the week they joined. The last cell in each row is the week in progress. Cohorts under {COHORT_MIN} show counts.
          </p>
        </Section>

        <div className="admin-pair">
          <Section title="How far learners get" note="Everyone, all time">
            <ul className="admin-funnel">
              {steps.map((s) => (
                <li key={s.label}>
                  <span>{s.label}</span>
                  <span className="admin-funnel__track">
                    <span className="admin-funnel__bar" style={{ width: `${steps[0].value ? (s.value / steps[0].value) * 100 : 0}%` }} />
                  </span>
                  <b>
                    {s.value}
                    {steps[0].value ? <span className="muted small"> {pct(s.value / steps[0].value)}</span> : null}
                  </b>
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Days active in the last 28" note={`${month.size} learners`}>
            <div className="admin-curve" role="img" aria-label="Learners by how many of the last 28 days they were active">
              {curve.map((c) => (
                <span key={c.days} className="admin-curve__col" title={`${c.users} active on ${c.days} day${c.days === 1 ? '' : 's'}`}>
                  {c.users ? <span className="admin-curve__bar" style={{ height: `${(c.users / curveTop) * 100}%` }} /> : null}
                </span>
              ))}
            </div>
            <div className="viz__x" aria-hidden="true">
              <span>1 day</span>
              <span>14</span>
              <span>28 days</span>
            </div>
          </Section>
        </div>

        <Section title="What learners use" note="Last 28 days">
          {modes.length ? (
            <div className="admin-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th scope="col">Mode</th>
                    <th scope="col">Learners</th>
                    <th scope="col">Of the 28 days' actives</th>
                    <th scope="col">Sessions</th>
                    <th scope="col">Moves found</th>
                  </tr>
                </thead>
                <tbody>
                  {modes.map((m) => (
                    <tr key={m.mode}>
                      <th scope="row">{m.label}</th>
                      <td>{m.users}</td>
                      <td>{month.size ? pct(m.users / month.size) : ''}</td>
                      <td>{m.sessions}</td>
                      <td>{m.moves.toLocaleString('en-GB')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted">Nobody has practised in the last 28 days.</p>
          )}
          <p className="muted small">Recall counts everyone who answered a card; its sessions count finished rounds.</p>
        </Section>
      </div>
    </main>
  );
}
