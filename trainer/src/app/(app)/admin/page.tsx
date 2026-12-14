import Link from 'next/link';
import AdminNav from '@/components/admin/AdminNav';
import { Columns } from '@/components/admin/Charts';
import { AdminTable, QaToggle, Section, fmtDate, pct } from '@/components/admin/parts';
import { Tile } from '@/components/stats/Charts';
import PageHead from '@/components/ui/PageHead';
import { requireAdmin } from '@/lib/admin/access';
import { activity, learners } from '@/lib/admin/data';
import {
  DAYS_SHOWN,
  MONTH_DAYS,
  activeByDay,
  activeIn,
  cohorts,
  dailyActives,
  funnel,
  growthAccounting,
  modeUse,
  monthStart,
  powerCurve,
  quickRatio,
  stickiness,
  weekOf,
  weeklySignups,
} from '@/lib/admin/metrics';
import { feedbackCounts } from '@/lib/feedbackData';
import { dayIn } from '@/lib/progress';
import { fmtDay, shiftDay } from '@/lib/stats';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Admin', robots: { index: false } };

const WEEKS_SHOWN = 12;
const SIGNUP_WEEKS = 26;
/** Below this many learners a cohort shows its count, not a percentage one person would swing. */
const COHORT_MIN = 10;

const shortDay = (day: string) => fmtDay(day, { day: 'numeric', month: 'short' });

export default async function AdminOverview({ searchParams }: PageProps<'/admin'>) {
  await requireAdmin('/admin');
  const withQa = (await searchParams).qa === '1';
  const today = dayIn('UTC');
  // Growth accounting compares each week with the one before, so read a week further back than shown.
  const since = [shiftDay(today, 1 - DAYS_SHOWN), shiftDay(weekOf(today), -7 * WEEKS_SHOWN)].sort()[0];
  const [rows, people, feedback] = await Promise.all([activity({ withQa, since }), learners(monthStart(today), withQa), feedbackCounts(withQa)]);

  const byDay = activeByDay(rows);
  const activeToday = byDay.get(today)?.size ?? 0;
  const activeWeek = activeIn(byDay, today, 7).size;
  const activeWeekBefore = activeIn(byDay, shiftDay(today, -7), 7).size;
  const monthActives = activeIn(byDay, today, MONTH_DAYS);
  const sticky = stickiness(byDay, today);
  const joinedThisWeek = people.filter((p) => weekOf(p.joined) === weekOf(today)).length;
  const firstActive = new Map(people.filter((p) => p.firstActive).map((p) => [p.id, p.firstActive!]));
  const growth = growthAccounting(rows, firstActive, today, WEEKS_SHOWN);
  const lastWeek = growth.at(-2)!;
  const lastWeekRatio = quickRatio(lastWeek);
  const steps = funnel(people);
  const signedUp = steps[0].value;
  const modes = modeUse(rows.filter((r) => r.day >= monthStart(today)));
  const dailyPoints = dailyActives(byDay, today, DAYS_SHOWN).map((d) => ({ label: fmtDay(d.day), value: d.value }));
  const signupPoints = weeklySignups(people, today, SIGNUP_WEEKS).map((w) => ({ label: `Week of ${shortDay(w.day)}`, value: w.value }));
  const curvePoints = powerCurve(byDay, today).map((c) => ({ label: `Active on ${c.days} day${c.days === 1 ? '' : 's'}`, value: c.users }));
  const cohortRows = cohorts(people, rows, today, WEEKS_SHOWN).reverse();

  return (
    <main className="pg">
      <PageHead
        title="Admin"
        lead={`How ChessLab is growing and how it's used. Days are UTC; a learner is active on a day they practise or answer Recall.${withQa ? ' QA accounts included.' : ''}`}
        actions={
          <>
            <Link href={`/admin/feedback?status=new${withQa ? '&qa=1' : ''}`} className={`btn btn--sm ${feedback.new ? 'btn--gold' : 'btn--secondary'}`}>
              {feedback.new ? `Feedback: ${feedback.new} new` : 'No new feedback'}
            </Link>
            <QaToggle path="/admin" withQa={withQa} />
          </>
        }
      >
        <AdminNav />
      </PageHead>
      <div className="page admin">
        <div className="stat-tiles admin-tiles">
          <Tile label="Learners" value={people.length} note={`${joinedThisWeek} joined this week`} />
          <Tile label="Active today" value={activeToday} note="The UTC day so far" />
          <Tile label="Active in 7 days" value={activeWeek} note={`${activeWeekBefore} the 7 days before`} />
          <Tile label={`Active in ${MONTH_DAYS} days`} value={monthActives.size} note={people.length ? `${pct(monthActives.size / people.length)} of learners` : null} />
          <Tile label="Stickiness" value={sticky === null ? 'None yet' : pct(sticky)} note={`An average day's share of the ${MONTH_DAYS} days' actives`} />
          <Tile
            label="Quick ratio"
            value={lastWeekRatio === null ? (lastWeek.fresh + lastWeek.resurrected ? 'No losses' : 'None yet') : lastWeekRatio.toFixed(1)}
            note={`Last week: ${lastWeek.fresh + lastWeek.resurrected} gained for ${lastWeek.churned} lost`}
          />
        </div>

        <div className="admin-pair">
          <Section title="Active learners each day" note={`Last ${DAYS_SHOWN} days`}>
            <Columns points={dailyPoints} axis={[shortDay(shiftDay(today, 1 - DAYS_SHOWN)), shortDay(shiftDay(today, -Math.floor(DAYS_SHOWN / 2))), 'Today']} noun={['learner', 'Learners']} isLastPartial />
          </Section>
          <Section title="Signups each week" note={`Last ${SIGNUP_WEEKS} weeks`}>
            <Columns points={signupPoints} axis={[signupPoints[0].label, signupPoints[SIGNUP_WEEKS / 2].label, 'This week']} noun={['signup', 'Signups']} isLastPartial />
          </Section>
        </div>

        <Section title="Growth by week" note="Who was active each week, and who stopped">
          <AdminTable head={['Week of', 'Active', 'New', 'Stayed', 'Came back', 'Stopped', 'Quick ratio']}>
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
                <td>{quickRatio(g)?.toFixed(1) ?? ''}</td>
              </tr>
            ))}
          </AdminTable>
          <p className="muted small">Quick ratio is learners gained (new and come back) for each one who stopped: above 1 the active base grows.</p>
        </Section>

        <Section title="Retention by signup week" note="The share of each week's signups active in each week after">
          <AdminTable head={['Joined', 'Learners', ...Array.from({ length: WEEKS_SHOWN }, (_, w) => `W${w}`)]}>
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
                      className={`admin-cohort${w === c.weeks.length - 1 ? ' admin-cohort--partial' : ''}`}
                      style={{ '--share': share } as React.CSSProperties}
                      title={`${active} of ${c.size}`}
                    >
                      {c.size < COHORT_MIN ? `${active}/${c.size}` : pct(share)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </AdminTable>
          <p className="muted small">W0 is the week they joined. The last cell in each row is the week in progress. Cohorts under {COHORT_MIN} show counts.</p>
        </Section>

        <div className="admin-pair">
          <Section title="How far learners get" note="Everyone, all time">
            <ul className="admin-funnel">
              {steps.map((s) => (
                <li key={s.label}>
                  <span>{s.label}</span>
                  <span className="admin-funnel__track">
                    <span className="admin-funnel__bar" style={{ width: `${signedUp ? (s.value / signedUp) * 100 : 0}%` }} />
                  </span>
                  <b>
                    {s.value}
                    {signedUp ? <span className="muted small"> {pct(s.value / signedUp)}</span> : null}
                  </b>
                </li>
              ))}
            </ul>
          </Section>

          <Section title={`Days active in the last ${MONTH_DAYS}`} note={`${monthActives.size} learners`}>
            <Columns points={curvePoints} axis={['1 day', String(MONTH_DAYS / 2), `${MONTH_DAYS} days`]} noun={['learner', 'Learners']} />
          </Section>
        </div>

        <Section title="What learners use" note={`Last ${MONTH_DAYS} days`}>
          {modes.length ? (
            <AdminTable head={['Mode', 'Learners', `Of the ${MONTH_DAYS} days' actives`, 'Sessions', 'Moves found']}>
              {modes.map((m) => (
                <tr key={m.mode}>
                  <th scope="row">{m.label}</th>
                  <td>{m.users}</td>
                  <td>{monthActives.size ? pct(m.users / monthActives.size) : ''}</td>
                  <td>{m.sessions}</td>
                  <td>{m.moves.toLocaleString('en-GB')}</td>
                </tr>
              ))}
            </AdminTable>
          ) : (
            <p className="muted">Nobody has practised in the last {MONTH_DAYS} days.</p>
          )}
          <p className="muted small">Recall counts everyone who answered a card; its sessions count finished rounds.</p>
        </Section>
      </div>
    </main>
  );
}
