import { wearItem } from '@/app/wardrobe-actions';
import Hop from '@/components/mascot/Hop';
import PageHead from '@/components/ui/PageHead';
import { getFun } from '@/lib/fun';
import { EVOLUTIONS, HOP, RUN_WORTH_SAYING, evolutionFor, evolutionLevel, evolutionRanks, nextEvolutionLine, type HopState } from '@/lib/mascots';
import { requirePageUser } from '@/lib/session';
import { BARE, ITEMS, SLOTS, itemById } from '@/lib/wardrobe';
import { getWardrobe, type Wardrobe } from '@/lib/wardrobeData';
import NewMark from './NewMark';
import SeeWardrobe from './SeeWardrobe';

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
  const [{ level }, wardrobe] = await Promise.all([getFun(user.id), getWardrobe(user.id)]);
  const now = evolutionFor(level.level);
  const { outfit } = wardrobe;
  return (
    <main className="pg">
      <PageHead
        title={HOP}
        lead="Your knight. He watches your moves, winces at a miss, catches fire on a run, grows up as you level and earns things to wear."
        aside={
          <span className="hop-stage">
            <Hop stage={now.stage} outfit={outfit} state="ready" size="xl" live label={`${HOP}, ${now.name.toLowerCase()}`} />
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

        <WardrobeSection wardrobe={wardrobe} stage={now.stage} />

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
                  <Hop stage={now.stage} outfit={outfit} state={s.state} heat={s.heat} crown={s.state === 'crown' ? 2 : undefined} size="md" />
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

/** Three slots, every piece in each: the learner puts on what Hop has earned and sees how to earn the rest. */
function WardrobeSection({ wardrobe, stage }: { wardrobe: Wardrobe; stage: number }) {
  const { earned, outfit, picks, unseen } = wardrobe;
  return (
    <section className="section" id="wardrobe" aria-labelledby="wardrobe-title">
      {unseen.length ? <SeeWardrobe /> : null}
      <div className="section__head">
        <h2 className="section__title" id="wardrobe-title">
          {HOP}&rsquo;s wardrobe
        </h2>
        <span className="muted">
          {picks.head || picks.neck || picks.back ? 'Pick what he wears' : 'Until you pick, he wears what is in season, else his newest piece'}
        </span>
      </div>
      {SLOTS.map(({ slot, name }) => {
        const worn = outfit[slot];
        return (
          <div key={slot} className="wardrobe__slot">
            <div className="wardrobe__head">
              <h3 className="wardrobe__name">{name}</h3>
              <span className="wardrobe__worn">{worn ? `Wearing the ${itemById(worn)!.noun}` : 'Nothing on'}</span>
              {worn ? (
                <form action={wearItem}>
                  <input type="hidden" name="slot" value={slot} />
                  <button type="submit" name="item" value="none" className="btn btn--secondary btn--sm">
                    Take it off<span className="sr-only"> ({itemById(worn)!.noun})</span>
                  </button>
                </form>
              ) : null}
            </div>
            <ul className="wardrobe">
              {ITEMS.filter((i) => i.slot === slot).map((item) => {
                const isEarned = !!earned[item.id];
                const isWorn = worn === item.id;
                return (
                  <li key={item.id} className={`wardrobe__item${isEarned ? '' : ' wardrobe__item--locked'}${isWorn ? ' wardrobe__item--worn' : ''}`}>
                    <span className="wardrobe__art">
                      <Hop stage={stage} outfit={{ ...BARE, [slot]: item.id }} size="md" />
                    </span>
                    <b>{item.name}</b>
                    {item.season ? <span className="wardrobe__tag wardrobe__tag--season">{item.season.label}</span> : null}
                    {isEarned ? <NewMark isNew={unseen.includes(item.id)} /> : null}
                    {isWorn ? (
                      <span className="wardrobe__wearing">Wearing</span>
                    ) : isEarned ? (
                      <form action={wearItem} className="wardrobe__pick">
                        <input type="hidden" name="slot" value={slot} />
                        <button type="submit" name="item" value={item.id} className="btn btn--sm btn--block">
                          Wear<span className="sr-only"> the {item.noun}</span>
                        </button>
                      </form>
                    ) : (
                      <span className="wardrobe__rule">{item.rule}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
