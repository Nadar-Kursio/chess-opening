import { Face } from '@/components/session/SparParts';
import CourseTile from '@/components/ui/CourseTile';
import PageHead from '@/components/ui/PageHead';
import { Play } from '@/components/ui/icons';
import { courses } from '@/lib/catalog';
import { getClub, getOpening } from '@/lib/content';
import { sidesTaught } from '@/lib/course';
import { requirePageUser } from '@/lib/session';
import { OPPONENTS } from '@/lib/spar';
import { getSparRecords } from '@/lib/sparBests';
import '../../../spar.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Sparring' };

export default async function SparHub() {
  const user = await requirePageUser('/play/spar');
  const { bests, played } = await getSparRecords(user.id);
  const games = (n: number) => n.toLocaleString('en-GB');

  const rows = courses().flatMap((o) => {
    const club = getClub(o.id);
    if (!club) return [];
    const op = getOpening(o.id);
    const sides = sidesTaught(op);
    return sides.map((side) => ({
        key: `${o.id}|${side}`,
        href: sides.length > 1 ? `/play/spar/${o.id}?side=${side}` : `/play/spar/${o.id}`,
        id: o.id,
        name: o.name,
        side,
        best: bests.get(`${o.id}|${side}`) ?? 0,
        played: played.get(o.id) ?? 0,
        club,
      }));
  });
  const sample = rows[0]?.club;

  return (
    <main className="pg">
      <PageHead
        title="Sparring partner"
        lead="Play your opening against a club opponent who moves the way real club players do. The common lines come up most, and you find out where your prep runs out."
        back={{ href: '/play', label: 'Play' }}
        aside={
          <div className="spar-hero__faces" aria-hidden="true">
            {OPPONENTS.map((o) => (
              <Face key={o.id} id={o.id} size="lg" />
            ))}
          </div>
        }
      />

      <div className="page">
        <section className="section">
          <h2 className="section__title">Pick a course</h2>
          {rows.length ? (
            <div className="tiles">
              {rows.map((r) => (
                <CourseTile
                  key={r.key}
                  id={r.id}
                  href={r.href}
                  name={r.name}
                  side={r.side === 'white' ? 'As White' : 'As Black'}
                  action={
                    <>
                      <Play size={14} /> Play
                    </>
                  }
                >
                  <b className={r.best ? 'spar-best' : undefined}>
                    {r.best ? `Best: ${r.best} ${r.best === 1 ? 'move' : 'moves'} in book` : 'Not played yet'}
                  </b>
                  {r.played ? `${r.played} ${r.played === 1 ? 'game' : 'games'} played` : null}
                </CourseTile>
              ))}
            </div>
          ) : (
            <p className="muted">No course has club data yet.</p>
          )}
        </section>

        <section className="section">
          <h2 className="section__title">How it works</h2>
          <ol className="spar-rules">
            <li>
              <b>Three lives.</b> A move that isn’t the course’s costs one. Where the engine rates your move as good too, it costs
              nothing.
            </li>
            <li>
              <b>Stay in book.</b> Your score is how many of your moves you play before the game leaves the course.
            </li>
            <li>
              <b>Every answer counts.</b> The moves you find go into Recall like any other session.
            </li>
          </ol>
          {sample ? (
            <p className="muted small">
              Moves come from {sample.source}, players rated {sample.elo[0]} to {sample.elo[1]}, bullet left out:{' '}
              {games(sample.scanned)} games.
            </p>
          ) : null}
        </section>
      </div>
    </main>
  );
}
