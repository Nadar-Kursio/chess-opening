import Link from 'next/link';
import MascotWelcome from '@/components/mascot/MascotWelcome';
import CourseCard from '@/components/ui/CourseCard';
import DayRing from '@/components/ui/DayRing';
import MiniBoard from '@/components/ui/MiniBoard';
import WeekStrip from '@/components/ui/WeekStrip';
import { Book, Brain, Check, ChevronRight, Flag, Flame, Play, Swords, Target, Trap } from '@/components/ui/icons';
import { courseCard, isFeatured, sideLabel, trapCourses } from '@/lib/catalog';
import { getOpening } from '@/lib/content';
import { coverIndex } from '@/lib/cover';
import { colourName, lineBySlug, toMove } from '@/lib/course';
import { getToday } from '@/lib/daily';
import { questDoors } from '@/lib/questDoors';
import { getFun } from '@/lib/fun';
import { getMascot } from '@/lib/mascotChoice';
import { getPlayRecord } from '@/lib/playRecord';
import { getPulse, learnerTimezone } from '@/lib/progress';
import type { Door, QuestState } from '@/lib/quests';
import { requirePageUser } from '@/lib/session';
import {
  anotherRound,
  backlogNote,
  boardCaption,
  dayAction,
  dayProgress,
  dayStatus,
  headline,
  later,
  movedPiece,
  nextWhere,
  type PlanItem,
} from '@/lib/today';
import { trapEntries } from '@/lib/trapAlbum';
import type { Ply } from '@/lib/types';
import { XP } from '@/lib/xp';
import '../home.css';
import '../daily.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Learn' };

type Card = ReturnType<typeof courseCard>;

export default async function Home() {
  const user = await requirePageUser('/');
  const [today, pulse, tz, fun, mascot, record, doors] = await Promise.all([
    getToday(user.id),
    getPulse(user.id),
    learnerTimezone(),
    getFun(user.id),
    getMascot(user.id).catch(() => null),
    getPlayRecord(user.id),
    questDoors(user.id),
  ]);

  const { cards, repertoire, progress } = today;
  const firstRun = progress.size === 0;
  const firstName = (user.name || '').split(' ')[0];

  return (
    <main className="home">
      <section className="today" aria-labelledby="today-title">
        <div className="today__inner">
          {firstRun ? (
            <FirstRun name={firstName} featured={repertoire.filter((c) => isFeatured(c.summary.id))} />
          ) : (
            <Today today={today} tz={tz} pulse={pulse} quests={fun.quests} questsDone={fun.questsDone} doors={doors} />
          )}
        </div>
      </section>

      <div className="home__body">
        {mascot ? null : <MascotWelcome level={fun.level.level} />}

        <section className="home__section" aria-labelledby="rep-title">
          <h2 id="rep-title" className="home__title">
            {firstRun ? 'Every course' : 'Your repertoire'}
          </h2>
          {(['white', 'black'] as const).map((side) => {
            const group = repertoire.filter((c) => c.summary.orientation === side);
            return group.length ? (
              <div key={side} className="home__group">
                <h3 className="home__sub">{side === 'white' ? 'As White' : 'As Black'}</h3>
                <div className="covers">
                  {group.map((c) => (
                    <CourseCard key={c.summary.id} card={c} />
                  ))}
                </div>
              </div>
            ) : null;
          })}
        </section>

        <TrapShelf cards={cards} record={record} />
      </div>
    </main>
  );
}

function Today({
  today,
  tz,
  pulse,
  quests,
  questsDone,
  doors,
}: {
  today: Awaited<ReturnType<typeof getToday>>;
  tz: string;
  pulse: Awaited<ReturnType<typeof getPulse>>;
  quests: QuestState[];
  questsDone: boolean;
  doors: Map<string, Door | null>;
}) {
  const { resume, input, plan, spar } = today;
  const next = input.next;
  const op = resume ? getOpening(resume.summary.id) : null;
  const line = op && resume?.progress.next ? lineBySlug(op, resume.progress.next.slug) : null;
  const ply = line ? line.plies[Math.min(line.plies.length - 1, 8)] : null;

  const progress = dayProgress(input);
  const status = dayStatus(progress);
  const action = dayAction(input);
  const backlog = backlogNote(input);
  const keepGoing = later(input);
  const caption = boardCaption(input);
  const another = !action && input.round.another ? input.round.another : 0;

  return (
    <div className={`today__grid${ply ? '' : ' today__grid--solo'}`}>
      <article className={`day${progress.isClear ? ' day--clear' : ''}`} aria-labelledby="today-title">
        <div className="day__head">
          {progress.total ? <DayRing progress={progress} /> : null}
          <div className="day__titles">
            <span className="day__eyebrow">
              {dayPart(tz)}
              {status ? ` · ${status}` : ''}
            </span>
            <h1 id="today-title" className="day__title">
              {headline(input)}
            </h1>
          </div>
        </div>
        {backlog ? <p className="day__lead">{backlog}</p> : null}
        {input.done.length || plan.length ? (
          <ol className="plan">
            {input.done.map((d) => (
              <li key={`${d.kind}-${d.at}`}>
                <div className="plan__item plan__item--timed plan__item--done">
                  <span className="plan__icon" aria-hidden="true">
                    <Check size={22} />
                  </span>
                  <span className="plan__text">
                    <b>{d.title}</b>
                    <span>{d.sub}</span>
                  </span>
                  <span className="plan__minutes">{d.isExtra ? 'Extra' : 'Done'}</span>
                </div>
              </li>
            ))}
            {plan.map((p, i) => (
              <li key={`${p.kind}-${i}`}>
                <Link href={p.href} className={`plan__item plan__item--timed${i === 0 ? ' plan__item--first' : ''}`}>
                  <span className="plan__icon" aria-hidden="true">
                    <PlanIcon kind={p.kind} />
                  </span>
                  <span className="plan__text">
                    <b>{p.title}</b>
                    <span>{p.sub}</span>
                  </span>
                  <span className="plan__minutes">{p.minutes} min</span>
                </Link>
              </li>
            ))}
          </ol>
        ) : null}
        {action ? (
          <Link href={action.href} className="btn btn--gold btn--lg day__go">
            {action.label}
          </Link>
        ) : null}
        {action && !keepGoing && !spar ? null : (
          <div className="day__more">
            {action ? null : <span className="day__more-title">Keep going</span>}
            <ul className="today__more" aria-label="Keep going">
              {keepGoing ? (
                <li>
                  <Link href={keepGoing.next.href} className="today__more-link">
                    <Book size={18} /> {keepGoing.why === 'backlog' ? 'Learn anyway' : 'Up next'}: {nextWhere(keepGoing.next)}
                  </Link>
                </li>
              ) : null}
              {another ? (
                <li>
                  <Link href="/recall/session" className="today__more-link">
                    <Brain size={18} /> {anotherRound(another)}
                  </Link>
                </li>
              ) : null}
              {spar ? (
                <li>
                  <Link href={spar.href} className="today__more-link">
                    <Swords size={18} /> Spar a club opponent with your {spar.courseName}
                  </Link>
                </li>
              ) : null}
              {action || keepGoing || another || spar ? null : (
                <li>
                  <Link href="/play" className="today__more-link">
                    <Play size={18} /> Find something to play
                  </Link>
                </li>
              )}
            </ul>
          </div>
        )}
        <Bonus quests={quests} isCleared={questsDone} doors={doors} />
        <div className="day__streak">
          <span className={`day__flame${pulse.streak ? '' : ' day__flame--cold'}`} aria-hidden="true">
            <Flame size={18} />
          </span>
          <b>{pulse.streak ? `${pulse.streak}-day streak` : 'No streak yet'}</b>
          <WeekStrip week={pulse.week} size={12} className="day__week" />
        </div>
      </article>
      {resume && ply && line && next && caption ? (
        <figure className="today__board">
          {/* The same place as the plan's chapter step, for a tap on the picture; the plan's link is the one in the tab order. */}
          <Link href={next.href} className="today__board-link" tabIndex={-1} aria-hidden="true">
            <MiniBoard fen={ply.fen} flipped={resume.summary.orientation === 'black'} last={ply} />
          </Link>
          <figcaption>
            <span className="today__board-lead">{caption.lead}</span>
            <span>{caption.isTomorrow ? `After ${position(ply)}` : `${resume.summary.name}, after ${position(ply)}`}</span>
          </figcaption>
        </figure>
      ) : null}
    </div>
  );
}

/** Today's quests as bonus lines under the plan: each open one opens its session, a done one is ticked. */
function Bonus({ quests, isCleared, doors }: { quests: QuestState[]; isCleared: boolean; doors: Map<string, Door | null> }) {
  const cleared = quests.filter((q) => q.done).length;
  return (
    <section className="bonus" aria-labelledby="bonus-title">
      <div className="bonus__head">
        <h2 id="bonus-title" className="bonus__title">
          Bonus quests
        </h2>
        <span className="bonus__note">
          {isCleared ? `All three cleared: +${XP.questDay} XP` : `${cleared} of 3 · all three earn ${XP.questDay} XP`}
        </span>
      </div>
      <ul className="bonus__list">
        {quests.map((q) => {
          const door = doors.get(q.id);
          return (
            <li key={q.id}>
              {door ? (
                <Link href={door.href} className="bonus__item" aria-label={`${q.title}, ${q.value} of ${q.goal}: ${door.where}`}>
                  <span className="bonus__check" aria-hidden="true" />
                  <span className="bonus__text">
                    <b>{q.title}</b>
                    <span>{door.where}</span>
                  </span>
                  <ChevronRight size={16} className="bonus__go" />
                </Link>
              ) : (
                <span className="bonus__item bonus__item--done">
                  <span className="bonus__check" aria-hidden="true">
                    <Check size={14} />
                  </span>
                  <span className="bonus__text">
                    <b>{q.title}</b>
                  </span>
                  <span className="bonus__xp">+{XP.quest} XP</span>
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function PlanIcon({ kind }: { kind: PlanItem['kind'] }) {
  if (kind === 'round') return <Brain size={22} />;
  if (kind === 'learn') return <Book size={22} />;
  if (kind === 'checkpoint') return <Flag size={22} />;
  return <Target size={22} />;
}

/** A newcomer's Today: one recommended first lesson, the first featured course for White, and the other featured courses beside it. */
function FirstRun({ name, featured }: { name: string; featured: Card[] }) {
  const first = featured.find((c) => c.summary.orientation === 'white' && c.progress.next) ?? featured.find((c) => c.progress.next);
  const others = featured.filter((c) => c !== first && c.progress.next);
  return (
    <div className="today__text">
      <div className="today__head">
        <span className="today__eyebrow">{name ? `Welcome to ChessLab, ${name}.` : 'Welcome to ChessLab.'}</span>
        <h1 id="today-title" className="today__title">
          Pick your first opening.
        </h1>
        <p className="today__lead">
          Each course is a handful of chapters. The coach walks you through a line, you play it back from memory, and Recall brings the
          moves back before you forget them.
        </p>
      </div>
      {first ? (
        <div className="today__go">
          <Link href={first.progress.next!.href} className="btn btn--gold btn--lg">
            <Play size={18} /> Start your first lesson
          </Link>
          <span className="today__hint">
            {first.summary.name}, chapter 1: {first.progress.next!.name}
          </span>
        </div>
      ) : null}
      <div className="picks">
        {(['white', 'black'] as const).map((side) => {
          const group = others.filter((c) => c.summary.orientation === side);
          return group.length ? (
            <div key={side} className="picks__group">
              <h2 className="picks__side">{side === 'white' ? 'As White' : 'As Black'}</h2>
              <ul className="picks__list">
                {group.map(({ summary: o, progress, hero }) => (
                  <li key={o.id}>
                    <Link href={progress.next!.href} className="pick" data-cover={coverIndex(o.id)}>
                      <span className={`pick__swatch glyph--${movedPiece(hero.san)}`} aria-hidden="true" />
                      <span className="pick__text">
                        <b>{o.name}</b>
                        <span>{o.tagline}</span>
                        <span className="pick__meta">
                          {o.level} · start chapter 1
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null;
        })}
      </div>
      <span className="today__hint">Or pick another opening above, or look through every course below. You can study as many as you like.</span>
    </div>
  );
}

/** The trap courses as a shelf: each one collected once it's sprung in a real or sparring game. */
function TrapShelf({ cards, record }: { cards: Card[]; record: Awaited<ReturnType<typeof getPlayRecord>> }) {
  const traps = trapCourses();
  const sprung = new Set(
    trapEntries(
      traps.map((o) => getOpening(o.id)),
      record.traps,
    )
      .filter((e) => e.events.sprung.length)
      .map((e) => e.id),
  );
  return (
    <section className="home__section" id="traps" aria-labelledby="traps-title">
      <div className="home__head">
        <div>
          <h2 id="traps-title" className="home__title">
            Traps
          </h2>
          <p className="home__note">Spring one in a rated or sparring game and it joins your collection.</p>
        </div>
        <Link href="/traps/collection" className="home__link">
          <Trap size={18} /> {sprung.size} of {traps.length} collected
        </Link>
      </div>
      <ul className="shelf">
        {traps.map((o) => {
          const c = cards.find((x) => x.summary.id === o.id)!;
          const got = sprung.has(o.id);
          return (
            <li key={o.id}>
              <Link
                href={`/openings/${o.id}`}
                className={`shelf__item${got ? ' shelf__item--got' : c.progress.done ? ' shelf__item--started' : ''}`}
                data-cover={coverIndex(o.id)}
              >
                <span className={`shelf__glyph glyph--${movedPiece(c.hero.san)}`} aria-hidden="true" />
                <b>{o.name}</b>
                <span className="shelf__state">
                  {got ? 'Collected' : c.progress.done ? `${c.progress.pct}% learned` : sideLabel(o.orientation)}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const position = (ply: Ply) => `${ply.num}. ${colourName(toMove(ply))} to play`;

function dayPart(tz: string) {
  const now = new Date();
  const h = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: tz }).format(now));
  const day = new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: tz }).format(now);
  return `${day} ${h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'}`;
}
