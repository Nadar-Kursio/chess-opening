import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import AdminNav from '@/components/admin/AdminNav';
import { Section, fmtMoment } from '@/components/admin/parts';
import MiniBoard from '@/components/ui/MiniBoard';
import PageHead from '@/components/ui/PageHead';
import { markFeedback } from '@/app/feedback-actions';
import { requireAdmin } from '@/lib/admin/access';
import { FEEDBACK_KINDS, FEEDBACK_STATUSES, STATUS_IDS, sitePath } from '@/lib/feedback';
import { feedbackItem } from '@/lib/feedbackData';
import '@/app/feedback.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Feedback · Admin', robots: { index: false } };

const MARK_LABEL = { new: 'Mark as new', seen: 'Mark seen', done: 'Mark done' } as const;

export default async function AdminFeedbackItem({ params, searchParams }: PageProps<'/admin/feedback/[id]'>) {
  const { id } = await params;
  await requireAdmin(`/admin/feedback/${encodeURIComponent(id)}`);
  if (!/^\d{1,15}$/.test(id)) notFound();
  const item = await feedbackItem(Number(id));
  if (!item) notFound();
  const qa = (await searchParams).qa === '1' ? '?qa=1' : '';
  const c = item.context;
  // Checked again here: a link to anywhere but this site is printed, not followed.
  const page = sitePath(c.path);
  const facts: [string, ReactNode][] = [
    ['Learner', <Link key="who" href={`/admin/users/${encodeURIComponent(item.userId)}${qa}`}>{`${item.name} (${item.email})`}</Link>],
    ['Sent', `${fmtMoment(item.createdAt)} UTC`],
    ['Page', page ? <Link key="page" href={page}>{page}</Link> : c.path],
  ];
  if (c.title) facts.push(['Page title', c.title]);
  if (c.url) facts.push(['Address', c.url]);
  if (c.course) facts.push(['Course', c.course.name ? <Link key="course" href={`/openings/${encodeURIComponent(c.course.id)}`}>{c.course.name}</Link> : `${c.course.id} (not a course)`]);
  if (c.chapter) facts.push(['Chapter', c.chapter.name ?? `${c.chapter.slug} (not a chapter)`]);
  if (c.step) facts.push(['Step', c.step]);
  if (c.unit) facts.push(['Unit', c.unit]);
  if (c.mode) facts.push(['Mode', c.mode]);
  if (c.fen) facts.push(['Position', <code key="fen">{c.fen}</code>]);
  if (c.viewport) facts.push(['Screen', `${c.viewport.width} × ${c.viewport.height}${c.viewport.dpr ? ` at ${c.viewport.dpr}x` : ''}`]);
  if (c.scheme) facts.push(['Colours', c.scheme === 'dark' ? 'Dark' : 'Light']);
  if (c.userAgent) facts.push(['Browser', c.userAgent]);
  if (c.commit) facts.push(['Build', <code key="build">{c.commit}</code>]);

  return (
    <main className="pg">
      <PageHead
        title={`${FEEDBACK_KINDS[item.kind]} from ${item.name}`}
        lead={
          <>
            <span className={`chip feedback-status--${item.status}`}>{FEEDBACK_STATUSES[item.status]}</span> Sent {fmtMoment(item.createdAt)} UTC
          </>
        }
        back={{ href: `/admin/feedback${qa}`, label: 'All feedback' }}
        actions={STATUS_IDS.filter((s) => s !== item.status).map((s) => (
          <form key={s} action={markFeedback.bind(null, item.id, s)}>
            <button type="submit" className={`btn btn--sm ${s === 'done' ? 'btn--gold' : 'btn--secondary'}`}>
              {MARK_LABEL[s]}
            </button>
          </form>
        ))}
      >
        <AdminNav />
      </PageHead>
      <div className="page admin">
        <Section title="Message">
          <p className="feedback-message">{item.message}</p>
        </Section>

        {item.hasScreenshot ? (
          <Section title="Screenshot" note="Opens full size">
            <a href={`/api/admin/feedback/${item.id}/screenshot`} target="_blank" rel="noopener" className="feedback-shot">
              <img src={`/api/admin/feedback/${item.id}/screenshot`} alt={`What ${item.name} saw on ${c.path}`} />
            </a>
          </Section>
        ) : null}

        <div className="admin-pair">
          <Section title="Where it was sent from">
            <dl className="feedback-facts">
              {facts.map(([term, value]) => (
                <div key={term}>
                  <dt>{term}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </Section>
          {c.board ? (
            <Section title="The board" note={c.fen?.endsWith(' b') ? 'Black to move' : c.fen?.endsWith(' w') ? 'White to move' : undefined}>
              <div className="feedback-board">
                <MiniBoard fen={c.board} />
              </div>
            </Section>
          ) : null}
        </div>
      </div>
    </main>
  );
}
