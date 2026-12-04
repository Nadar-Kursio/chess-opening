import Link from 'next/link';
import CourseMark from '@/components/ui/CourseMark';
import PageHead from '@/components/ui/PageHead';
import { Bolt, ChevronRight, Shuffle, Swords, Trap } from '@/components/ui/icons';
import { courseCard, courses, isFeatured, sideLabel } from '@/lib/catalog';
import { getProgress } from '@/lib/progress';
import { requirePageUser } from '@/lib/session';
import '../../play.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Play' };

export default async function PlayPage() {
  const user = await requirePageUser('/play');
  const progress = await getProgress(user.id);
  const cards = courses()
    .filter((o) => o.section !== 'traps')
    .map((o) => courseCard(o, progress.get(o.id)));
  const started = cards.filter((c) => c.progress.done > 0);
  // A newcomer still gets something to play: the repertoire the home page leads with.
  const listed = started.length ? started : cards.filter((c) => isFeatured(c.summary.id));

  return (
    <main className="pg">
      <PageHead title="Play" lead="Put what you learned to work, against a clock or an opponent." />
      <div className="page play">
        <section className="play__modes" aria-label="Game modes">
          <Link href="/play/spar" className="play-mode play-mode--spar rise">
            <span className="play-mode__icon" aria-hidden="true">
              <Swords size={28} />
            </span>
            <span className="play-mode__text">
              <b className="play-mode__title">Spar a club opponent</b>
              <span>They answer the way 1200 to 2000 players on Lichess do. Stay in your prep as long as you can.</span>
            </span>
            <span className="btn btn--primary play-mode__cta">Start a game</span>
          </Link>
          <Link href="/play/rush" className="play-mode play-mode--rush rise" style={{ '--i': 1 } as React.CSSProperties}>
            <span className="play-mode__icon" aria-hidden="true">
              <Bolt size={28} />
            </span>
            <span className="play-mode__text">
              <b className="play-mode__title">Opening Rush</b>
              <span>Three minutes, three strikes. Find as many of your moves as you can before the clock runs out.</span>
            </span>
            <span className="btn btn--gold play-mode__cta">Start a rush</span>
          </Link>
        </section>

        <section className="section">
          <div>
            <h2 className="section__title">{started.length ? 'Practise your courses' : 'Practise a course'}</h2>
            <p className="muted small">
              Free practice: the opponent picks any line the course covers. Shuffle drills the lines in a random order.
            </p>
          </div>
          <ul className="rows">
            {listed.map((c) => (
              <li key={c.summary.id} className="play-course">
                <CourseMark id={c.summary.id} size="md" />
                <span className="play-course__name">
                  <b>{c.summary.name}</b>
                  <span className="muted small">{sideLabel(c.summary.orientation)}</span>
                </span>
                <span className="play-course__go">
                  <Link href={`/openings/${c.summary.id}/practice`} className="btn btn--sm">
                    <Swords size={16} /> Free practice
                  </Link>
                  <Link
                    href={`/openings/${c.summary.id}/shuffle`}
                    className="btn btn--sm btn--ghost"
                    aria-label={`Shuffle drill, ${c.summary.name}`}
                  >
                    <Shuffle size={16} /> Shuffle
                  </Link>
                </span>
              </li>
            ))}
            <li>
              <Link href="/#traps" className="play-traps">
                <span className="play-traps__icon" aria-hidden="true">
                  <Trap size={20} />
                </span>
                <span className="play-course__name">
                  <b>Traps</b>
                  <span className="muted small">Short courses on the traps that win games quickly</span>
                </span>
                <ChevronRight size={20} className="play-traps__go" />
              </Link>
            </li>
          </ul>
        </section>
      </div>
    </main>
  );
}
