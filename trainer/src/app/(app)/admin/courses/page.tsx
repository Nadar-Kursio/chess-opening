import AdminNav from '@/components/admin/AdminNav';
import { QaToggle, pct } from '@/components/admin/parts';
import PageHead from '@/components/ui/PageHead';
import { requireAdmin } from '@/lib/admin/access';
import { chaptersLearned, courseActivity } from '@/lib/admin/data';
import { courses } from '@/lib/catalog';
import { getOpening } from '@/lib/content';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Courses · Admin', robots: { index: false } };

export default async function AdminCourses({ searchParams }: PageProps<'/admin/courses'>) {
  await requireAdmin('/admin/courses');
  const withQa = (await searchParams).qa === '1';
  const [learned, recent] = await Promise.all([chaptersLearned(withQa), courseActivity(withQa)]);

  const recentOf = new Map(recent.map((r) => [r.openingId, r]));
  const rows = courses().map((summary) => {
    const op = getOpening(summary.id);
    const mine = learned.filter((l) => l.openingId === op.id);
    const byUser = new Map<string, Set<string>>();
    for (const l of mine) {
      let slugs = byUser.get(l.userId);
      if (!slugs) byUser.set(l.userId, (slugs = new Set()));
      slugs.add(l.slug);
    }
    const chapters = op.lines.map((line) => ({ name: line.name, learners: mine.filter((l) => l.slug === line.slug).length }));
    const finished = [...byUser.values()].filter((slugs) => op.lines.every((l) => slugs.has(l.slug))).length;
    return { id: op.id, name: op.name, learners: byUser.size, finished, chapters, recent: recentOf.get(op.id) };
  });
  rows.sort((a, b) => b.learners - a.learners || (b.recent?.learners ?? 0) - (a.recent?.learners ?? 0));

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
        <div className="admin-scroll">
          <table className="admin-table">
            <thead>
              <tr>
                <th scope="col">Course</th>
                <th scope="col">Learners</th>
                <th scope="col">Finished every chapter</th>
                <th scope="col">Practised in 28 days</th>
                <th scope="col">Sessions in 28 days</th>
                <th scope="col">Recall in 28 days</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <th scope="row">{r.name}</th>
                  <td>{r.learners || ''}</td>
                  <td>{r.finished || ''}</td>
                  <td>{r.recent?.learners || ''}</td>
                  <td>{r.recent?.sessions || ''}</td>
                  <td>{r.recent?.answered ? `${pct(r.recent.remembered / r.recent.answered)} of ${r.recent.answered}` : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted small">A learner is anyone who has finished Learn for one of the course's chapters.</p>

        <section className="admin-section" aria-label="Chapter by chapter">
          <div className="admin-section__head">
            <h2>Chapter by chapter</h2>
            <span className="muted small">Learners who finished Learn for each chapter</span>
          </div>
          {rows
            .filter((r) => r.learners)
            .map((r) => {
              const top = Math.max(1, ...r.chapters.map((c) => c.learners));
              return (
                <details key={r.id} className="admin-course">
                  <summary>
                    <b>{r.name}</b> <span className="muted small">{r.learners} learner{r.learners === 1 ? '' : 's'}</span>
                  </summary>
                  <ol className="admin-funnel">
                    {r.chapters.map((c) => (
                      <li key={c.name}>
                        <span>{c.name}</span>
                        <span className="admin-funnel__track">
                          <span className="admin-funnel__bar" style={{ width: `${(c.learners / top) * 100}%` }} />
                        </span>
                        <b>{c.learners}</b>
                      </li>
                    ))}
                  </ol>
                </details>
              );
            })}
        </section>
      </div>
    </main>
  );
}
