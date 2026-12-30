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
import { getHeldToday, getToday } from '@/lib/daily';
import { getFun } from '@/lib/fun';
import { outOfRecallLine } from '@/lib/inRecall';
import { getMascot } from '@/lib/mascotChoice';
import { getPlayRecord } from '@/lib/playRecord';
import { getPausedLessons, getPulse, learnerTimezone } from '@/lib/progress';
import { questDoors } from '@/lib/questDoors';
import type { Door, QuestState } from '@/lib/quests';
import { requirePageUser } from '@/lib/session';
import {
  anotherRound,
  backlogNote,
  countWord,
  boardCaption,
  dayAction,
  dayProgress,
  dayStatus,
  finishDrill,
  headline,
  later,
  movedPiece,
  nextWhere,
  type PlanItem,
  type Tick,
  type TodayInput,
} from '@/lib/today';
import { trapEntries } from '@/lib/trapAlbum';
import type { Ply } from '@/lib/types';
import { XP } from '@/lib/xp';
import '../home.css';
import '../daily.css';
import '../pause.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Learn' };

type Card = ReturnType<typeof courseCard>;

export default async function Home() {
  const user = await requirePageUser('/');
  const [today, held, pausedLessons, pulse, tz, fun, mascot, record, doors] = await Promise.all([
    getToday(user.id),
    getHeldToday(user.id),
    getPausedLessons(user.id),
    getPulse(user.id),
    learnerTimezone(),
    getFun(user.id),
    getMascot(user.id).catch(() => null),
    getPlayRecord(user.id),
    questDoors(user.id),
  ]);

  const { cards, repertoire, progress, paused } = today;
  const firstRun = progress.size === 0;
  const firstName = (user.name || '').split(' ')[0];
  const lessonsOutCount = [...pausedLessons].reduce((n, [id, slugs]) => n + (paused.has(id) ? 0 : slugs.size), 0);
  const outOfRecall =
    paused.size || lessonsOutCount
      ? outOfRecallLine(
          cards.filter((c) => paused.has(c.summary.id)).map((c) => c.summary.name),
          held.length,
          lessonsOutCount,
        )
      : null;

  return (
    <main className="home">
      <section className="today" aria-labelledby="today-title">
        <div className="today__inner">
          {firstRun ? (
            <FirstRun name={firstName} featured={repertoire.filter((c) => isFeatured(c.summary.id))} />
          ) : (
            <YourDay today={today} tz={tz} pulse={pulse} outOfRecall={outOfRecall} bonus={<Bonus quests={fun.quests} isCleared={fun.questsDone} doors={doors} />} />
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
                    <CourseCard key={c.summary.id} card={c} isInRecall={!paused.has(c.summary.id)} />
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

/** Home's one daily surface: the plan as the day's goal, its ring, the bonus quests and the streak, beside the board. */
function YourDay({
  today,
  tz,
  pulse,
  outOfRecall,
  bonus,
}: {
  today: Awaited<ReturnType<typeof getToday>>;
  tz: string;
  pulse: Awaited<ReturnType<typeof getPulse>>;
  /** What is out of daily Recall, when anything is. */
  outOfRecall: string | null;
  bonus: React.ReactNode;
}) {
  const { input, plan, spar } = today;
  const progress = dayProgress(input);
  const status = dayStatus(progress);
  const action = dayAction(input);
  const backlog = backlogNote(input);
  const links = action ? learnAnyway(input) : keepGoing(input, spar);
  const board = boardOf(today);

  return (
    <div className={`today__grid${board ? '' : ' today__grid--solo'}`}>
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
        <DayPlan done={input.done} plan={plan} />
        {action ? (
          <Link href={action.href} className="btn btn--gold btn--lg day__go">
            {action.label}
          </Link>
        ) : null}
        {links.length ? <KeepGoing links={links} isTitled={!action} /> : null}
        {bonus}
        <div className="day__streak">
          <span className={`day__flame${pulse.streak ? '' : ' day__flame--cold'}`} aria-hidden="true">
            <Flame size={18} />
          </span>
          <b>{pulse.streak ? `${pulse.streak}-day streak` : 'No streak yet'}</b>
          <WeekStrip week={pulse.week} size={12} className="day__week week--felt" />
        </div>
        {outOfRecall ? (
          <Link href="/recall#courses-in-recall" className="day__out tap-link">
            {outOfRecall}
          </Link>
        ) : null}
      </article>
      {board ? <DayBoard {...board} /> : null}
    </div>
  );
}

/** The day's checklist: what is done, ticked in the order it was done, then what is left. */
function DayPlan({ done, plan }: { done: Tick[]; plan: PlanItem[] }) {
  if (!done.length && !plan.length) return null;
  return (
    <ol className="plan">
      {done.map((d, i) => (
        <li key={`done-${i}`}>
          <PlanRow icon={<Check size={22} />} title={d.title} sub={d.sub} aside={d.isExtra ? 'Extra' : 'Done'} />
        </li>
      ))}
      {plan.map((p, i) => (
        <li key={`${p.kind}-${i}`}>
          <PlanRow icon={<PlanIcon kind={p.kind} />} title={p.title} sub={p.sub} aside={`${p.minutes} min`} href={p.href} isFirst={i === 0} />
        </li>
      ))}
    </ol>
  );
}

function PlanRow({ icon, title, sub, aside, href, isFirst = false }: { icon: React.ReactNode; title: string; sub: string; aside: string; href?: string; isFirst?: boolean }) {
  const body = (
    <>
      <span className="plan__icon" aria-hidden="true">
        {icon}
      </span>
      <span className="plan__text">
        <b>{title}</b>
        <span>{sub}</span>
      </span>
      <span className="plan__minutes">{aside}</span>
    </>
  );
  return href ? (
    <Link href={href} className={`plan__item plan__item--timed${isFirst ? ' plan__item--first' : ''}`}>
      {body}
    </Link>
  ) : (
    <div className="plan__item plan__item--timed plan__item--done">{body}</div>
  );
}

interface MoreLink {
  href: string;
  icon: React.ReactNode;
  label: string;
}

/** Before the day is done the only way past the plan is a lesson a backlog holds back, offered beside the note that says why. */
function learnAnyway(input: TodayInput): MoreLink[] {
  const held = later(input);
  return held?.why === 'backlog' ? [{ href: held.next.href, icon: <Book size={18} />, label: `Learn anyway: ${nextWhere(held.next)}` }] : [];
}

/** Once the day is done: the course's next thing, another round, a sparring game, or anything to play. */
function keepGoing(input: TodayInput, spar: Awaited<ReturnType<typeof getToday>>['spar']): MoreLink[] {
  const next = later(input);
  const waiting = input.tomorrow;
  const another = input.round.another;
  const links: MoreLink[] = [
    ...(waiting ? [{ href: waiting.href, icon: <Flag size={18} />, label: `${waiting.label}: ${nextWhere(waiting)}` }] : []),
    ...(next
      ? [{ href: next.next.href, icon: <Book size={18} />, label: next.why === 'drill' ? finishDrill(next.next) : `${waiting ? 'Or start now' : 'Up next'}: ${nextWhere(next.next)}` }]
      : []),
    ...(another ? [{ href: '/recall/session', icon: <Brain size={18} />, label: anotherRound(another) }] : []),
    ...(spar ? [{ href: spar.href, icon: <Swords size={18} />, label: `Spar a club opponent with your ${spar.courseName}` }] : []),
  ];
  return links.length ? links : [{ href: '/play', icon: <Play size={18} />, label: 'Find something to play' }];
}

/** Quiet ways on past the plan, titled once the day is done. */
function KeepGoing({ links, isTitled }: { links: MoreLink[]; isTitled: boolean }) {
  return (
    <div className="day__more">
      {isTitled ? <span className="day__more-title">Keep going</span> : null}
      <ul className="today__more" aria-label="Keep going">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="today__more-link">
              {l.icon} {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The board Home shows beside the card: the position of the step its caption names, and the caption. */
function boardOf({ input }: Awaited<ReturnType<typeof getToday>>) {
  const caption = boardCaption(input);
  if (!caption) return null;
  const { step } = caption;
  const op = getOpening(step.courseId);
  const line = lineBySlug(op, step.slug);
  const ply = line ? line.plies[Math.min(line.plies.length - 1, 8)] : null;
  return ply ? { href: caption.isLink ? step.href : null, isFlipped: op.orientation === 'black', ply, lead: caption.lead } : null;
}

/** Where the learner is in their course, as a board captioned with today's lesson, the one a backlog holds back, or tomorrow's. */
function DayBoard({ href, isFlipped, ply, lead }: NonNullable<ReturnType<typeof boardOf>>) {
  const board = <MiniBoard fen={ply.fen} flipped={isFlipped} last={ply} />;
  return (
    <figure className="today__board">
      {href ? (
        // The gold button's own next item, for a tap on the picture; the plan's link is the one in the tab order.
        <Link href={href} className="today__board-link" tabIndex={-1} aria-hidden="true">
          {board}
        </Link>
      ) : (
        board
      )}
      <figcaption>
        <span>{lead}</span>
        <span>After {position(ply)}</span>
      </figcaption>
    </figure>
  );
}

/** Today's quests as bonus lines under the plan: each open one opens its session, a done one is ticked. */
function Bonus({ quests, isCleared, doors }: { quests: QuestState[]; isCleared: boolean; doors: Map<string, Door | null> }) {
  const cleared = quests.filter((q) => q.done).length;
  const all = countWord(quests.length).toLowerCase();
  return (
    <section className="bonus" aria-labelledby="bonus-title">
      <div className="bonus__head">
        <h2 id="bonus-title" className="bonus__title">
          Bonus quests
        </h2>
        <span className="bonus__note">
          {isCleared ? `All ${all} cleared: +${XP.questDay} XP` : `${cleared} of ${quests.length} · all ${all} earn ${XP.questDay} XP`}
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
