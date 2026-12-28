import Hop from '@/components/mascot/Hop';
import PageHead from '@/components/ui/PageHead';
import { getFun } from '@/lib/fun';
import { EVOLUTIONS, HOP, RUN_WORTH_SAYING, evolutionFor, evolutionLevel, evolutionRanks, nextEvolutionLine, type HopState } from '@/lib/mascots';
import { requirePageUser } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Hop' };

/** What sets each state off, as the gallery captions it. */
const STATES: { state: HopState; heat?: number; title: string; when: string }[] = [
  { state: 'watching', title: 'Watching', when: 'Your move. He keeps an eye on the board.' },
  { state: 'found', title: 'Found it', when: 'A move the course teaches. He leaps at 5 in a row, at 10 and every ten after.' },
  { state: 'wince', title: 'A miss', when: 'Ears back, then on to the next try.' },
  { state: 'idle', heat: RUN_WORTH_SAYING, title: 'On a run', when: 'Sparks at 3 in a row, a glowing mane at 5, fire at 10.' },
  { state: 'crown', title: 'A crown rises', when: 'He lifts it, in the metal the chapter reached.' },
  { state: 'levelup', title: 'Level up', when: 'A new evolution, revealed on the level-up card.' },
  { state: 'drowsy', title: 'Drowsy', when: 'On Home, while today’s Recall round waits.' },
  { state: 'ready', title: 'Ready', when: 'On Home, once the round is done.' },
];

/** Hop's page: how he grows with the learner's level, where they are on that path, and what he does. */
export default async function HopPage() {
  const user = await requirePageUser('/mascot');
  const { level } = await getFun(user.id);
  const now = evolutionFor(level.level);
  return (
    <main className="pg">
      <PageHead
        title={HOP}
        lead="Your knight. He watches your moves, winces at a miss, catches fire on a run and grows up as you level."
        aside={
          <span className="hop-stage">
            <Hop stage={now.stage} state="ready" size="xl" live label={`${HOP}, ${now.name.toLowerCase()}`} />
          </span>
        }
      >
        <p className="band__meta">
          Level {level.level}, {level.name}. {HOP} is a {now.name.toLowerCase()}. {nextEvolutionLine(level.level)}
        </p>
      </PageHead>

      <div className="page">
        <section className="section" aria-labelledby="ladder-title">
          <div className="section__head">
            <h2 className="section__title" id="ladder-title">
              How {HOP} grows
            </h2>
            <span className="muted">Four evolutions across the ranks</span>
          </div>
          <ol className="hop-ladder">
            {EVOLUTIONS.map((e) => {
              const isReached = e.stage <= now.stage;
              const isNow = e.stage === now.stage;
              return (
                <li key={e.id} className={`hop-ladder__step${isNow ? ' hop-ladder__step--now' : ''}${isReached ? '' : ' hop-ladder__step--locked'}`}>
                  <span className="hop-ladder__square">
                    <Hop stage={e.stage} size="lg" shadow={!isReached} />
                  </span>
                  <b className="hop-ladder__name">{e.name}</b>
                  <span className="hop-ladder__ranks">
                    Level {evolutionLevel(e)} · {evolutionRanks(e)}
                  </span>
                  {e.gain ? <span className="hop-ladder__gain">{e.gain}</span> : null}
                  <span className="hop-ladder__status">
                    {isNow ? 'You are here' : isReached ? 'Reached' : `Comes at level ${evolutionLevel(e)}`}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>

        <section className="section" aria-labelledby="states-title">
          <div className="section__head">
            <h2 className="section__title" id="states-title">
              What {HOP} does
            </h2>
            <span className="muted">He speaks only when something is worth saying</span>
          </div>
          <ul className="hop-states">
            {STATES.map((s) => (
              <li key={s.title} className="hop-states__item">
                <span className="hop-states__art">
                  <Hop stage={now.stage} state={s.state} heat={s.heat} crown={s.state === 'crown' ? 2 : undefined} size="md" />
                </span>
                <b>{s.title}</b>
                <span>{s.when}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
