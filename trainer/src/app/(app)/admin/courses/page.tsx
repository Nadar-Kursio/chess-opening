import AdminNav from '@/components/admin/AdminNav';
import { AdminTable, QaToggle, Section, pct } from '@/components/admin/parts';
import PageHead from '@/components/ui/PageHead';
import { requireAdmin } from '@/lib/admin/access';
import { chaptersLearned, courseActivity } from '@/lib/admin/data';
import { MONTH_DAYS, courseReach, monthStart } from '@/lib/admin/metrics';
import { courses } from '@/lib/catalog';
import { getOpening } from '@/lib/content';
import { dayIn } from '@/lib/progress';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Courses · Admin', robots: { index: false } };

export default async function AdminCourses({ searchParams }: PageProps<'/admin/courses'>) {
  await requireAdmin('/admin/courses');
  const withQa = (await searchParams).qa === '1';
  const [learned, recent] = await Promise.all([chaptersLearned(withQa), courseActivity(monthStart(dayIn('UTC')), withQa)]);

  const recentByCourse = new Map(recent.map((r) => [r.openingId, r]));
  const courseRows = courses()
    .map((summary) => {
      const op = getOpening(summary.id);
      const reach = courseReach(
        op.lines.map((l) => l.slug),
        learned.filter((l) => l.openingId === op.id),
      );
      return { id: op.id, name: op.name, chapterNames: op.lines.map((l) => l.name), ...reach, recent: recentByCourse.get(op.id) };
    })
    .sort((a, b) => b.learners - a.learners || (b.recent?.learners ?? 0) - (a.recent?.learners ?? 0));

  return (
    <main className="pg">
      <PageHead
        title="Courses"
        lead={`Who learns what, and how far they get.${withQa ? ' QA accounts included.' : ''}`}
        actions={<QaToggle path="/admin/courses" withQa={withQa} />}
      >
        <AdminNav />
      </PageHead>
      <div className="page admin">
        <Section title="Every course" note="A learner is anyone who has finished Learn for one of the course's chapters">
          <AdminTable
            head={['Course', 'Learners', 'Finished every chapter', `Practised in ${MONTH_DAYS} days`, `Sessions in ${MONTH_DAYS} days`, `Recall in ${MONTH_DAYS} days`]}
          >
            {courseRows.map((r) => (
              <tr key={r.id}>
                <th scope="row">{r.name}</th>
                <td>{r.learners || ''}</td>
                <td>{r.finished || ''}</td>
                <td>{r.recent?.learners || ''}</td>
                <td>{r.recent?.sessions || ''}</td>
                <td>{r.recent?.answered ? `${pct(r.recent.remembered / r.recent.answered)} of ${r.recent.answered}` : ''}</td>
              </tr>
            ))}
          </AdminTable>
        </Section>

        <Section title="Chapter by chapter" note="Learners who finished Learn for each chapter">
          {courseRows
            .filter((r) => r.learners)
            .map((r) => {
              const top = Math.max(1, ...r.chapters);
              return (
                <details key={r.id} className="admin-course">
                  <summary>
                    <b>{r.name}</b> <span className="muted small">{r.learners} learner{r.learners === 1 ? '' : 's'}</span>
                  </summary>
                  <ol className="admin-funnel">
                    {r.chapters.map((n, i) => (
                      <li key={r.chapterNames[i]}>
                        <span>{r.chapterNames[i]}</span>
                        <span className="admin-funnel__track">
                          <span className="admin-funnel__bar" style={{ width: `${(n / top) * 100}%` }} />
                        </span>
                        <b>{n}</b>
                      </li>
                    ))}
                  </ol>
                </details>
              );
            })}
        </Section>
      </div>
    </main>
  );
}
