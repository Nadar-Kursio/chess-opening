import Link from 'next/link';
import AdminNav from '@/components/admin/AdminNav';
import { AdminTable, QaToggle, fmtMoment } from '@/components/admin/parts';
import PageHead from '@/components/ui/PageHead';
import { requireAdmin } from '@/lib/admin/access';
import { FEEDBACK_KINDS, FEEDBACK_STATUSES, KIND_IDS, STATUS_IDS, isKind, isStatus, preview } from '@/lib/feedback';
import { LIST_MAX, feedbackCounts, feedbackList } from '@/lib/feedbackData';
import '@/app/feedback.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Feedback · Admin', robots: { index: false } };

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');

export default async function AdminFeedback({ searchParams }: PageProps<'/admin/feedback'>) {
  await requireAdmin('/admin/feedback');
  const params = await searchParams;
  const withQa = one(params.qa) === '1';
  const kindParam = one(params.kind);
  const kind = isKind(kindParam) ? kindParam : null;
  const statusParam = one(params.status);
  const status = isStatus(statusParam) ? statusParam : null;
  const [items, counts] = await Promise.all([feedbackList({ kind, status, withQa }), feedbackCounts(withQa)]);
  const keptParams = { ...(kind ? { kind } : {}), ...(status ? { status } : {}) };
  const qa = withQa ? '?qa=1' : '';

  return (
    <main className="pg">
      <PageHead
        title="Feedback"
        lead={`${counts.new} new, ${counts.seen} seen, ${counts.done} done${withQa ? ', QA accounts included' : ''}. Times are UTC.`}
        actions={<QaToggle path="/admin/feedback" withQa={withQa} params={keptParams} />}
      >
        <AdminNav />
      </PageHead>
      <div className="page admin">
        <form className="admin-filters" action="/admin/feedback">
          <label className="field">
            <span>Kind</span>
            <select name="kind" defaultValue={kind ?? ''}>
              <option value="">Every kind</option>
              {KIND_IDS.map((k) => (
                <option key={k} value={k}>
                  {FEEDBACK_KINDS[k]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Status</span>
            <select name="status" defaultValue={status ?? ''}>
              <option value="">Any status</option>
              {STATUS_IDS.map((s) => (
                <option key={s} value={s}>
                  {FEEDBACK_STATUSES[s]} ({counts[s]})
                </option>
              ))}
            </select>
          </label>
          {withQa ? <input type="hidden" name="qa" value="1" /> : null}
          <button type="submit" className="btn btn--primary btn--sm">
            Show
          </button>
        </form>

        {items.length ? (
          <AdminTable head={['Message', 'Kind', 'Status', 'Learner', 'Page', 'Sent']}>
            {items.map((f) => (
              <tr key={f.id}>
                <th scope="row" className="feedback-cell">
                  <Link href={`/admin/feedback/${f.id}${qa}`} className="feedback-preview">
                    {preview(f.message)}
                  </Link>
                  {f.hasScreenshot ? <span className="chip admin-tag">Screenshot</span> : null}
                </th>
                <td>
                  <span className={`chip feedback-kind--${f.kind}`}>{FEEDBACK_KINDS[f.kind]}</span>
                </td>
                <td>
                  <span className={`chip feedback-status--${f.status}`}>{FEEDBACK_STATUSES[f.status]}</span>
                </td>
                <td>
                  <Link href={`/admin/users/${encodeURIComponent(f.userId)}${qa}`} className="admin-who">
                    <b>{f.name}</b>
                    <span>{f.email}</span>
                  </Link>
                </td>
                <td className="feedback-path">{f.context.path}</td>
                <td>{fmtMoment(f.createdAt)}</td>
              </tr>
            ))}
          </AdminTable>
        ) : (
          <p className="muted">{kind || status ? 'Nothing matches.' : 'No feedback yet.'}</p>
        )}
        {items.length === LIST_MAX ? <p className="muted small">The newest {LIST_MAX}. Narrow the kind or status to see older ones.</p> : null}
      </div>
    </main>
  );
}
