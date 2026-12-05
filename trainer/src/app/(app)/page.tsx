import Link from 'next/link';
import MascotWelcome from '@/components/mascot/MascotWelcome';
import CourseCard from '@/components/ui/CourseCard';
import MiniBoard from '@/components/ui/MiniBoard';
import WeekStrip from '@/components/ui/WeekStrip';
import { Book, Brain, Check, Flame, Swords, Target, Trap } from '@/components/ui/icons';
import { dueCards, endOfDay, syncDeck } from '@/lib/cards';
import { courseCard, courses, isFeatured, sideLabel, trapCourses } from '@/lib/catalog';
import { getClub, getOpening } from '@/lib/content';
import { coverIndex } from '@/lib/cover';
import { colourName, lineBySlug, sidesTaught, toMove } from '@/lib/course';
import { getFun } from '@/lib/fun';
import { getMascot } from '@/lib/mascotChoice';
import { getPlayRecord } from '@/lib/playRecord';
import { getProgress, getPulse, lastOpening, learnerTimezone } from '@/lib/progress';
import { ROUND_SIZE } from '@/lib/recall';
import { requirePageUser } from '@/lib/session';
import { headline, movedPiece, todayPlan, type PlanItem, type TodayInput } from '@/lib/today';
import { trapEntries } from '@/lib/trapAlbum';
import { XP } from '@/lib/xp';
import '../home.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Learn' };

type Card = ReturnType<typeof courseCard>;

export default async function Home() {
  const user = await requirePageUser('/');
  const [progress, pulse, recent, tz, fun, mascot, record] = await Promise.all([
    getProgress(user.id),
    getPulse(user.id),
    lastOpening(user.id),
    learnerTimezone(),
    getFun(user.id),
    getMascot(user.id).catch(() => null),
    getPlayRecord(user.id),
    syncDeck(user.id),
  ]);
  const due = await dueCards(user.id, endOfDay(tz));

  const cards = courses().map((o) => courseCard(o, progress.get(o.id)));
  const isTrap = (c: Card) => c.summary.section === 'traps';
  const repertoire = cards.filter((c) => !isTrap(c));
  const learned = (id: string) => [...(progress.get(id)?.values() ?? [])].filter((l) => l.learned_at).map((l) => l.line_slug);
  const firstRun = progress.size === 0;
  const firstName = (user.name || '').split(' ')[0];

  return (
    <main className="home">
      <section className="today" aria-labelledby="today-title">
        <div className="today__inner">
          {firstRun ? (
            <FirstRun name={firstName} featured={repertoire.filter((c) => isFeatured(c.summary.id))} />
          ) : (
            <Today cards={cards} repertoire={repertoire} recent={recent} due={due} tz={tz} pulse={pulse} learned={learned} />
          )}
        </div>
      </section>

      <div className="home__body">
        {firstRun ? null : (
          <section className="pulse" aria-label="Today’s goal, streak and quests">
            <div className="pulse__part">
              <GoalRing share={Math.min(1, pulse.today / pulse.goal)} />
              <span className="pulse__text">
                {pulse.today >= pulse.goal ? (
                  <>
                    <b>{pulse.today} moves today</b>
                    <span className="pulse__meta">Daily goal of {pulse.goal} done</span>
                  </>
                ) : (
                  <>
                    <b>
                      {pulse.today} of {pulse.goal} moves
                    </b>
                    <span className="pulse__meta">played today</span>
                  </>
                )}
              </span>
            </div>
            <div className="pulse__part">
              <span className={`pulse__flame${pulse.streak ? '' : ' pulse__flame--cold'}`}>
                <Flame size={24} />
              </span>
              <span className="pulse__text">
                <b>{pulse.streak ? `${pulse.streak}-day streak` : 'No streak yet'}</b>
                <WeekStrip week={pulse.week} size={12} className="pulse__week" />
              </span>
            </div>
            <div className="pulse__part pulse__part--quests">
              <span className="pulse__text">
                <b>
                  Daily quests {fun.quests.filter((q) => q.done).length}/3
                </b>
                <span className="pulse__meta">
                  {fun.questsDone ? `All three cleared: +${XP.questDay} XP.` : `Clear all three for ${XP.questDay} XP.`}
                </span>
              </span>
              <ul className="pulse__quests">
                {fun.quests.map((q) => (
                  <li key={q.id}>
                    <Link
                      href={q.href}
                      className={`pulse__quest${q.done ? ' pulse__quest--done' : ''}`}
                      aria-label={`${q.title}: ${q.done ? 'done' : `${q.value} of ${q.goal}`}`}
                    >
                      <span className="pulse__check" aria-hidden="true">
                        {q.done ? <Check size={14} /> : null}
                      </span>
                      <span className="pulse__quest-title">{q.title}</span>
                      <span className="pulse__meta">{q.done ? 'Done' : `${q.value}/${q.goal}`}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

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
  cards,
  repertoire,
  recent,
  due,
  tz,
  pulse,
  learned,
}: {
  cards: Card[];
  repertoire: Card[];
  recent: string | null;
  due: { openingId: string }[];
  tz: string;
  pulse: Awaited<ReturnType<typeof getPulse>>;
  learned: (id: string) => string[];
}) {
  // Pick up where the learner left off, else the first repertoire course with a step to do.
  const resume = cards.find((c) => c.summary.id === recent && c.progress.next) ?? repertoire.find((c) => c.progress.next) ?? null;
  const next = resume?.progress.next ?? null;
  const op = resume ? getOpening(resume.summary.id) : null;
  const line = op && next ? lineBySlug(op, next.slug) : null;
  const ply = line ? line.plies[Math.min(line.plies.length - 1, 8)] : null;

  const sparCourse = resume ?? cards.find((c) => c.summary.id === recent) ?? null;
  const sparClub = sparCourse && learned(sparCourse.summary.id).length ? getClub(sparCourse.summary.id) : null;
  const names = new Map(cards.map((c) => [c.summary.id, c.summary.name]));
  const input: TodayInput = {
    due: due.length,
    dueCourses: [...new Set(due.map((d) => d.openingId))].map((id) => names.get(id)!),
    roundSize: ROUND_SIZE,
    next:
      resume && next
        ? {
            courseId: resume.summary.id,
            courseName: resume.summary.name,
            chapter: resume.chapters.findIndex((ch) => ch.slug === next.slug),
            chapterName: next.name,
            slug: next.slug,
            step: next.step,
          }
        : null,
    spar:
      sparCourse && sparClub
        ? {
            href:
              sidesTaught(getOpening(sparCourse.summary.id)).length > 1
                ? `/play/spar/${sparCourse.summary.id}?side=${sparCourse.summary.orientation}`
                : `/play/spar/${sparCourse.summary.id}`,
            courseName: sparCourse.summary.name,
            elo: sparClub.elo,
          }
        : null,
  };
  const plan = todayPlan(input);
  const left = pulse.goal - pulse.today;

  return (
    <div className={`today__grid${ply ? '' : ' today__grid--solo'}`}>
      <div className="today__text">
        <div className="today__head">
          <span className="today__eyebrow">
            {dayPart(tz)}. {left > 0 ? `${left} ${left === 1 ? 'move' : 'moves'} to today’s goal.` : 'Daily goal done.'}
          </span>
          <h1 id="today-title" className="today__title">
            {headline(input)}
          </h1>
        </div>
        {plan.length ? (
          <>
            <ol className="plan">
              {plan.map((p, i) => (
                <li key={p.kind}>
                  <Link href={p.href} className={`plan__item${i === 0 ? ' plan__item--first' : ''}`}>
                    <span className="plan__icon" aria-hidden="true">
                      <PlanIcon kind={p.kind} />
                    </span>
                    <span className="plan__text">
                      <b>{p.title}</b>
                      <span>{p.sub}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
            <div className="today__go">
              <Link href={plan[0].href} className="btn btn--gold btn--lg">
                {plan[0].start}
              </Link>
              {plan.length > 1 ? <span className="today__hint">then the rest in order, or pick anything below</span> : null}
            </div>
          </>
        ) : (
          <div className="today__go">
            <Link href="/play" className="btn btn--gold btn--lg">
              Find something to play
            </Link>
          </div>
        )}
      </div>
      {resume && ply && line ? (
        <figure className="today__board">
          {/* The same place as the plan's chapter step, for a tap on the picture; the plan's link is the one in the tab order. */}
          <Link href={`/openings/${input.next!.courseId}/${input.next!.slug}/${input.next!.step}`} className="today__board-link" tabIndex={-1} aria-hidden="true">
            <MiniBoard fen={ply.fen} flipped={resume.summary.orientation === 'black'} last={ply} />
          </Link>
          <figcaption>
            <span>
              {resume.summary.name}, chapter {input.next!.chapter + 1}
            </span>
            <span>
              After {ply.num}. {colourName(toMove(ply))} to play
            </span>
          </figcaption>
        </figure>
      ) : null}
    </div>
  );
}

function PlanIcon({ kind }: { kind: PlanItem['kind'] }) {
  if (kind === 'recall') return <Brain size={22} />;
  if (kind === 'spar') return <Swords size={22} />;
  if (kind === 'learn') return <Book size={22} />;
  return <Target size={22} />;
}

/** A newcomer's Today: the featured courses, each starting at its first lesson. */
function FirstRun({ name, featured }: { name: string; featured: Card[] }) {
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
      <div className="picks">
        {(['white', 'black'] as const).map((side) => {
          const group = featured.filter((c) => c.summary.orientation === side);
          return group.length ? (
            <div key={side} className="picks__group">
              <h2 className="picks__side">{side === 'white' ? 'As White' : 'As Black'}</h2>
              <ul className="picks__list">
                {group.map(({ summary: o, chapters, hero }) => (
                  <li key={o.id}>
                    <Link href={`/openings/${o.id}/${chapters[0].slug}/learn`} className="pick" data-cover={coverIndex(o.id)}>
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
      <span className="today__hint">Or look through every course below. You can study as many as you like.</span>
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

function GoalRing({ share }: { share: number }) {
  const c = 2 * Math.PI * 20;
  return (
    <svg viewBox="0 0 48 48" className="pulse__ring" aria-hidden="true">
      <circle cx="24" cy="24" r="20" className="pulse__ring-track" />
      {share ? <circle cx="24" cy="24" r="20" className="pulse__ring-fill" strokeDasharray={`${share * c} ${c}`} transform="rotate(-90 24 24)" /> : null}
      {share >= 1 ? <path d="M16 24.5l5.5 5.5L32 19.5" className="pulse__ring-check" /> : null}
    </svg>
  );
}

function dayPart(tz: string) {
  const now = new Date();
  const h = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: tz }).format(now));
  const day = new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: tz }).format(now);
  return `${day} ${h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'}`;
}
