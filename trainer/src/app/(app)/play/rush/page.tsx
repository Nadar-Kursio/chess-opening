import Link from 'next/link';
import CourseTile from '@/components/ui/CourseTile';
import PageHead from '@/components/ui/PageHead';
import { Play } from '@/components/ui/icons';
import { courseCard, courses } from '@/lib/catalog';
import { rushBests } from '@/lib/fun';
import { getProgress } from '@/lib/progress';
import { RUSH_SECONDS, RUSH_STRIKES } from '@/lib/rush';
import { requirePageUser } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Opening Rush' };

export default async function RushPage() {
  const user = await requirePageUser('/play/rush');
  const [progress, bests] = await Promise.all([getProgress(user.id), rushBests(user.id)]);
  const cards = courses().map((o) => {
    const byLine = progress.get(o.id);
    const learned = byLine ? [...byLine.values()].filter((p) => p.learned_at).length : 0;
    return { card: courseCard(o, byLine), learned, best: bests.get(o.id)?.best ?? 0 };
  });
  // Courses the learner has started come first: those are the positions a run asks.
  const started = cards.filter((c) => c.learned > 0);
  const rest = cards.filter((c) => c.learned === 0);
  const overall = Math.max(0, ...[...bests.values()].map((b) => b.best));
  const allBest = bests.get('all')?.best ?? 0;

  return (
    <main className="pg">
      <PageHead
        title="Opening Rush"
        lead="Find your move in as many of your positions as you can before the clock runs out. A run of right answers multiplies your points."
        back={{ href: '/play', label: 'Play' }}
        actions={
          <>
            <Link href="/play/rush/run?course=all" className="btn btn--gold btn--lg">
              <Play size={18} /> Rush all my courses
            </Link>
            <span className="band__meta">
              {started.length
                ? `Positions from the ${started.reduce((k, c) => k + c.learned, 0)} chapters you’ve learned in ${started.length} course${started.length === 1 ? '' : 's'}`
                : 'You haven’t learned a chapter yet, so this asks from every course'}
              {allBest ? (
                <>
                  . Best: <b>{allBest}</b>
                </>
              ) : null}
            </span>
          </>
        }
      >
        <ul className="band-figs" aria-label="Rules">
          <li className="band-fig">
            <b>{RUSH_SECONDS / 60}:00</b>
            <span>on the clock</span>
          </li>
          <li className="band-fig">
            <b>{RUSH_STRIKES}</b>
            <span>strikes and you’re out</span>
          </li>
          <li className="band-fig">
            <b>×2 to ×4</b>
            <span>after 5 in a row</span>
          </li>
          {overall ? (
            <li className="band-fig band-fig--gold">
              <b>{overall}</b>
              <span>your personal best</span>
            </li>
          ) : null}
        </ul>
      </PageHead>

      <div className="page">
        {started.length ? <CourseList title="Your courses" items={started} /> : null}
        <CourseList title={started.length ? 'Every other course' : 'Or rush one course'} items={rest} />
      </div>
    </main>
  );
}

function CourseList({
  title,
  items,
}: {
  title: string;
  items: { card: ReturnType<typeof courseCard>; learned: number; best: number }[];
}) {
  if (!items.length) return null;
  return (
    <section className="section">
      <h2 className="section__title">{title}</h2>
      <div className="tiles">
        {items.map(({ card, learned, best }) => (
          <CourseTile
            key={card.summary.id}
            id={card.summary.id}
            href={`/play/rush/run?course=${card.summary.id}`}
            name={card.summary.name}
            side={card.summary.orientation === 'white' ? 'As White' : 'As Black'}
            action={
              <>
                <Play size={14} /> Rush
              </>
            }
          >
            <b>{best ? `Best ${best}` : 'No run yet'}</b>
            {learned ? `${learned} chapter${learned === 1 ? '' : 's'} learned` : 'Every position'}
          </CourseTile>
        ))}
      </div>
    </section>
  );
}
