import MiniBoard from '@/components/ui/MiniBoard';
import { Book, Retry, Swords } from '@/components/ui/icons';
import { getCatalog, getOpening } from '@/lib/content';
import HopMark from '@/components/mascot/HopMark';
import '@/app/pages.css';

/** A picture of what the course teaches: the first engine-marked brilliant move it has. */
function hero() {
  const ids = getCatalog().openings.map((o) => o.id);
  const id = ids.includes('friedliver') ? 'friedliver' : ids[0];
  const op = getOpening(id);
  const plies = op.lines[0].plies;
  const ply = plies.find((p) => p.mark === 'brilliant') ?? plies[Math.min(8, plies.length - 1)];
  return { ply, name: op.name };
}

const POINTS = [
  { icon: <Book size={20} />, text: 'A lesson for every line, then drills and quizzes until you play it from memory.' },
  { icon: <Swords size={20} />, text: 'Spar an opponent who picks the replies club players really choose.' },
  { icon: <Retry size={20} />, text: 'Recall brings each move back just before you’d forget it.' },
];

/** The first thing a visitor sees: the pitch and a board on the felt, with the form beside them. */
export default function AuthCard({ title, lead, children }: { title: string; lead: string; children: React.ReactNode }) {
  const { ply, name } = hero();
  return (
    <main className="welcome">
      <div className="welcome__inner">
        <div className="welcome__head">
          <div className="welcome__brand">
            <span className="brand__mark">
              <HopMark />
            </span>
            ChessLab
          </div>
          <h1 className="welcome__title">Learn your openings the way they stick.</h1>
          <p className="welcome__lead">
            Courses built from engine checks and what club players really play, so the moves you learn are the ones you meet.
          </p>
        </div>
        <section className="welcome__form" aria-labelledby="auth-title">
          <h2 id="auth-title">{title}</h2>
          <p className="muted">{lead}</p>
          {children}
        </section>
        <figure className="welcome__art">
          <div className="welcome__board">
            <MiniBoard fen={ply.fen} last={ply} />
          </div>
          <figcaption>
            {name}, {ply.num}
            {ply.mark === 'brilliant' ? ': a move the engine marks brilliant' : ''}
          </figcaption>
        </figure>
        <ul className="welcome__points">
          {POINTS.map((p) => (
            <li key={p.text}>
              <span className="welcome__icon" aria-hidden="true">
                {p.icon}
              </span>
              {p.text}
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
