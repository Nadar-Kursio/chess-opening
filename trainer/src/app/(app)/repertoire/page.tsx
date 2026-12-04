import CourseTile from '@/components/ui/CourseTile';
import { LevelLegend, MemoryBar, WeakMark } from '@/components/ui/Memory';
import PageHead from '@/components/ui/PageHead';
import { endOfDay, syncDeck } from '@/lib/cards';
import { courses } from '@/lib/catalog';
import { tallyTotal } from '@/lib/mastery';
import { learnerTimezone } from '@/lib/progress';
import { courseTallies, deckFacts } from '@/lib/repertoireData';
import { requirePageUser } from '@/lib/session';
import '../../repertoire.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Repertoire' };

export default async function RepertoireIndex() {
  const user = await requirePageUser('/repertoire');
  const tz = await learnerTimezone();
  await syncDeck(user.id);
  const all = courses();
  const tallies = courseTallies(await deckFacts(user.id, endOfDay(tz)), all.map((o) => o.id));
  const rows = all.map((o) => ({ o, ...tallies.get(o.id)! }));
  const started = rows.filter((r) => r.started);
  const rest = rows.filter((r) => !r.started);

  const list = (items: typeof rows) => (
    <div className="tiles">
      {items.map(({ o, tally }) => {
        const total = tallyTotal(tally);
        return (
          <CourseTile
            key={o.id}
            id={o.id}
            href={`/repertoire/${o.id}`}
            name={o.name}
            side={o.orientation === 'white' ? 'As White' : 'As Black'}
            action="Explore"
          >
            <span className="rep-tile__mem">
              <MemoryBar tally={tally} />
              {tally.weak ? (
                <span className="rep-tile__weak">
                  <WeakMark /> {tally.weak}
                </span>
              ) : null}
            </span>
            {total - tally.none} of {total} moves learned
          </CourseTile>
        );
      })}
    </div>
  );

  return (
    <main className="pg">
      <PageHead
        title="Repertoire"
        lead="Walk every line, branch and sideline a course teaches, and see at a glance which ones you remember and which are fading."
      />
      <div className="page">
        <LevelLegend />
        {started.length ? (
          <section className="section" aria-label="Courses you’ve started">
            <h2 className="section__title">Your courses</h2>
            {list(started)}
          </section>
        ) : null}
        <section className="section" aria-label="Other courses">
          <h2 className="section__title">{started.length ? 'Not started yet' : 'All courses'}</h2>
          {list(rest)}
        </section>
      </div>
    </main>
  );
}
