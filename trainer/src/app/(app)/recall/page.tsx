import Link from 'next/link';
import { Fragment } from 'react';
import { LevelRing } from '@/components/fun/LevelChip';
import WeekStrip from '@/components/ui/WeekStrip';
import CourseMark from '@/components/ui/CourseMark';
import RecallSwitch from '@/components/ui/RecallSwitch';
import DayRing from '@/components/ui/DayRing';
import PageHead from '@/components/ui/PageHead';
import { Bolt, Book, Check, ChevronRight, Flame, Play, Swords, Target } from '@/components/ui/icons';
import { deckByCourse, dueDates, endOfDay, syncDeck, type CourseMemory } from '@/lib/cards';
import { courses } from '@/lib/catalog';
import { getOpening } from '@/lib/content';
import { chapterNumber, lessonTitle } from '@/lib/course';
import { getDueToday, getHeldToday, getLessonHold, getToday } from '@/lib/daily';
import { dayName, dueByDay, nextDue } from '@/lib/dueDays';
import { getFun } from '@/lib/fun';
import { LEVEL_LABEL, LEVEL_NOTE, tallyWords, type Level } from '@/lib/mastery';
import { getPausedCourses, getPausedLessons, getProgress, getPulse, learnedIn, learnerTimezone, type Pulse } from '@/lib/progress';
import { chapterDue } from '@/lib/recall';
import { chapterCard, chaptersFirst, dueByCourse } from '@/lib/round';
import { requirePageUser } from '@/lib/session';
import { anotherRound, courseList, dayProgress, dayStatus, later, nextWhere, planAction, recallMinutes, roundLimit, roundNow, type DayProgress } from '@/lib/today';
import type { Level as XpLevel } from '@/lib/xp';
import Forecast, { type ForecastDay } from './Forecast';
import LessonRows, { type LessonRow } from './LessonRows';
import RoundPicker from './RoundPicker';
import '../../repertoire.css';
import '../../recall-home.css';
import '../../daily.css';
import '../../pause.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Recall' };

/** Strongest first, so each course's bar fills from the left like progress towards long-term memory. */
const STRONGEST_FIRST = ['mastered', 'familiar', 'learning', 'new'] as const;
/** The order a move climbs in, for the key. */
const CLIMB = ['new', 'learning', 'familiar', 'mastered'] as const;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export default async function RecallPage() {
  const user = await requirePageUser('/recall');
  const tz = await learnerTimezone();
  await syncDeck(user.id);
  const end = endOfDay(tz);
  const [dueToday, held, dated, pulse, fun, today, paused, pausedLessons, isLessonOut, progress] = await Promise.all([
    getDueToday(user.id),
    getHeldToday(user.id),
    dueDates(user.id),
    getPulse(user.id),
    getFun(user.id),
    getToday(user.id),
    getPausedCourses(user.id),
    getPausedLessons(user.id),
    getLessonHold(user.id),
    getProgress(user.id),
  ]);

  const decks = await deckByCourse(user.id, dueToday);
  const learned = learnedIn(progress);
  /** A course's lessons out of Recall in path order, each with every due move it teaches. */
  const lessonRows = (id: string): LessonRow[] => {
    const op = getOpening(id);
    const pausedSlugs = pausedLessons.get(id) ?? new Set<string>();
    const chapters = op.lines.map((l, i) => ({ slug: l.slug, number: chapterNumber(op, i) })).sort((a, b) => a.number - b.number);
    return [...chapters.map((ch) => ch.slug), ...(op.sidelines?.items ?? []).map((s) => s.slug)]
      .filter((slug) => pausedSlugs.has(slug))
      .map((slug) => ({ slug, name: lessonTitle(op, slug)!, due: chapterDue([...dueToday, ...held], op, slug, (lesson) => learned(id, lesson)).length }));
  };
  const heldBy = dueByCourse(held);
  // Today's column is today's round; the days after it, the deck's own dates.
  const schedule = [
    ...dueToday.map((d) => ({ openingId: d.openingId, due: new Date(0) })),
    ...dated.filter((c) => c.due >= end && !paused.has(c.openingId) && !isLessonOut?.(c.openingId, c.key)),
  ];
  const names = new Map(courses().map((o) => [o.id, o.name]));
  const due = decks.reduce((n, d) => n + d.due, 0);
  const cards = decks.reduce((n, d) => n + d.counts.new + d.counts.learning + d.counts.familiar + d.counts.mastered, 0);
  const days: ForecastDay[] = dueByDay(schedule, end).map((d) => ({
    ...dayName(d.offset, tz),
    total: d.total,
    courses: d.courses.map((c) => ({ name: names.get(c.id) ?? c.id, n: c.n })),
  }));
  const nextDay = nextDue(schedule, end);

  const { round, size } = today.day;
  const next = today.input.next;
  const step = next
    ? {
        href: next.href,
        title: next.kind === 'lesson' && next.step === 'learn' ? 'Learn the next chapter' : next.label,
        where: `${next.courseName}: ${next.chapterName}`,
      }
    : null;

  if (!cards) {
    return (
      <main className="pg">
        <PageHead
          title="Your memory deck is empty"
          lead="Every move you learn joins it. Recall then asks each one again just before you’d forget it, so your openings stay with you."
          actions={
            step ? (
              <>
                <Link href={step.href} className="btn btn--primary btn--lg">
                  <Play size={18} /> Learn your first chapter
                </Link>
                <span className="band__meta">{step.where}</span>
              </>
            ) : null
          }
        />
        <div className="page">
          <section className="section">
            <h2 className="section__title">How a move sticks</h2>
            <Climb wide />
          </section>
        </div>
      </main>
    );
  }

  const mastered = decks.reduce((n, d) => n + d.counts.mastered, 0);
  const answered = decks.some((d) => d.odds !== null);
  const then = today.plan[0];
  const keepGoing = later(today.input);
  const picker = <RoundPicker initial={size} />;
  const coursesLink =
    decks.length > 1 || paused.size || pausedLessons.size ? (
      <Link href="#courses-in-recall" className="rh-courses-link">
        Courses in Recall: {decks.filter((d) => !paused.has(d.id)).length} of {decks.length} <ChevronRight size={16} />
      </Link>
    ) : null;
  const tiles = <PulseTiles pulse={pulse} progress={dayProgress(today.input)} level={fun.level} />;
  const now = roundNow(round);
  const waiting = round.left ? round.rest : round.rest - round.second;
  const isChapterCard = chapterCard(getOpening, learned);
  const picked = new Set(chaptersFirst(dueToday, roundLimit(round, size), getOpening, learned));
  // Say so only when the round leaves a sideline's or a deviation's move for later.
  const isChaptersFirst = dueToday.some((d) => !picked.has(d) && !isChapterCard(d));

  return (
    <main className="pg">
      {now ? (
        <PageHead
          title={`${round.left ? '' : 'A second round: '}${plural(now, 'move')}, about ${plural(recallMinutes(now), 'minute')}`}
          lead={
            round.left
              ? `${courseList(today.input.dueCourses)}: ${isChaptersFirst ? 'your chapters’ moves come first, the ones you are likeliest to forget first.' : 'the moves you are likeliest to forget come first.'}`
              : `${plural(round.rest, 'move')} are due. Recall comes first today, before anything new.`
          }
          aside={tiles}
          actions={
            <>
              <Link href="/recall/session" className="btn btn--gold btn--lg">
                <Play size={18} /> Start round
              </Link>
              <span className="band__meta rh-due-note">
                {waiting > 0
                  ? `${plural(waiting, 'more move')} ${waiting === 1 ? 'is' : 'are'} due. They wait their turn for the next rounds.`
                  : 'That is everything due today.'}
              </span>
              {picker}
              {coursesLink}
            </>
          }
        />
      ) : due ? (
        <PageHead
          title={
            <span className="rh-done">
              <span className="rh-medal" aria-hidden="true">
                <Check size={26} />
              </span>
              Done for today
            </span>
          }
          lead={`${round.isBacklog ? 'That was today’s Recall, both rounds.' : 'That was today’s round.'} ${plural(due, 'more move')} ${due === 1 ? 'is' : 'are'} due and can wait.`}
          aside={tiles}
          actions={
            <>
              {then ? (
                <Link href={then.href} className="btn btn--gold btn--lg">
                  <Play size={18} /> {planAction(then).label}
                </Link>
              ) : null}
              {round.another ? (
                <Link href="/recall/session" className={`btn ${then ? 'btn--ghost' : 'btn--secondary'} btn--lg`}>
                  {anotherRound(round.another)}
                </Link>
              ) : null}
              {keepGoing ? (
                <Link href={keepGoing.next.href} className="btn btn--ghost btn--lg">
                  Keep going: {nextWhere(keepGoing.next)}
                </Link>
              ) : null}
              {picker}
              {coursesLink}
            </>
          }
        />
      ) : (
        <PageHead
          title={
            <span className="rh-done">
              <span className="rh-medal" aria-hidden="true">
                <Check size={26} />
              </span>
              All caught up
            </span>
          }
          lead={
            <>
              Nothing left to recall today.{' '}
              {nextDay ? (
                <>
                  Next: <b>{plural(nextDay.n, 'move')}</b> {dayName(nextDay.offset, tz).phrase}.
                </>
              ) : (
                'Learn a new chapter and its moves join your deck.'
              )}
            </>
          }
          aside={tiles}
          actions={
            <>
              {picker}
              {coursesLink}
            </>
          }
        >
          <p className="band__meta">
            <b>{mastered}</b> of your <b>{cards}</b> learned moves are in long-term memory.
          </p>
        </PageHead>
      )}

      <div className="page">
        {due ? null : (
          <section className="section" aria-label="What to do next">
            <h2 className="section__title">While your moves settle</h2>
            <div className="rh-steps">
              {step ? <StepLink href={step.href} icon={<Book size={22} />} title={step.title} sub={step.where} primary i={0} /> : null}
              {answered ? (
                <StepLink href="/stats/practice" icon={<Target size={22} />} title="Practise your shakiest moves" sub="The ten you’re likeliest to forget, asked early" i={1} />
              ) : null}
              <StepLink href="/play/spar" icon={<Swords size={22} />} title="Spar a club player" sub="Play your openings against moves real players choose" i={2} />
              <StepLink href="/play/rush" icon={<Bolt size={22} />} title="Opening Rush" sub="Find your moves against the clock" i={3} />
            </div>
          </section>
        )}

        <div className="rh-layout">
          <section id="courses-in-recall" className="section recall-courses">
            <div>
              <h2 className="section__title">Courses in Recall</h2>
              <p className="muted small">
                Switch a course off and its moves stop coming back in Recall, and Home stops suggesting its lessons. Your progress and crowns stay, and
                you can switch it back on any time.
              </p>
              {pausedLessons.size ? (
                <p className="muted small">A chapter or a sideline you switched off on its course page is listed under its course.</p>
              ) : null}
            </div>
            <ul className="recall-courses__list">
              {decks.map((d) => (
                <Fragment key={d.id}>
                  <li className="recall-courses__item">
                    <CourseMark id={d.id} />
                    <RecallSwitch openingId={d.id} name={d.name} isInRecall={!paused.has(d.id)} due={paused.has(d.id) ? (heldBy.get(d.id) ?? 0) : d.due} />
                  </li>
                  <LessonRows openingId={d.id} out={lessonRows(d.id)} />
                </Fragment>
              ))}
            </ul>
          </section>
          <section className="section rh-memory" aria-label="Memory by course">
            <div>
              <h2 className="section__title">Memory by course</h2>
              <p className="muted small">Each bar is every move the course can ask you, the ones you’ll keep longest on the left.</p>
            </div>
            <ul className="rows">
              {decks.map((d, i) => (
                <CourseRow key={d.id} deck={d} isInRecall={!paused.has(d.id)} i={i} />
              ))}
            </ul>
          </section>

          <aside className="rh-side">
            <section className="section">
              <div>
                <h2 className="section__title">Coming up</h2>
                <p className="muted small">Moves due each day: the day’s round in colour, what waits beyond it in grey. Today also holds any you didn’t get to.</p>
              </div>
              <Forecast days={days} size={size} />
            </section>
            <section className="section">
              <h2 className="section__title">How a move sticks</h2>
              <Climb />
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}

function PulseTiles({ pulse, progress, level }: { pulse: Pulse; progress: DayProgress; level: XpLevel }) {
  const today = pulse.week[pulse.week.length - 1];
  return (
    <div className="rh-pulse">
      <Link href="/stats" className={`rh-tile${pulse.streak ? '' : ' rh-tile--cold'}`}>
        <span className="rh-flame" aria-hidden="true">
          <Flame size={30} />
        </span>
        <span className="rh-tile__body">
          <b>{plural(pulse.streak, 'day')}</b>
          <span className="rh-tile__label">
            {today.practised ? 'Streak, and today counts' : pulse.streak ? 'Streak: practise today to keep it' : 'Practise today to start a streak'}
          </span>
          <WeekStrip week={pulse.week} size={12} className="rh-week week--felt" />
        </span>
      </Link>
      {progress.total ? (
        <Link href="/" className="rh-tile">
          <DayRing progress={progress} />
          <span className="rh-tile__body">
            <b>Today’s plan</b>
            <span className="rh-tile__label">{dayStatus(progress)}</span>
          </span>
        </Link>
      ) : null}
      <Link href="/achievements" className="rh-tile">
        <LevelRing level={level.level} share={level.share} />
        <span className="rh-tile__body">
          <b>
            Level {level.level} · {level.name}
          </b>
          <span className="rh-tile__label">{level.span - level.into} XP to the next level</span>
        </span>
      </Link>
    </div>
  );
}

function StepLink({ href, icon, title, sub, primary, i }: { href: string; icon: React.ReactNode; title: string; sub: string; primary?: boolean; i: number }) {
  return (
    <Link href={href} className={`card rh-step rise${primary ? ' rh-step--primary' : ''}`} style={{ '--i': i + 2 } as React.CSSProperties}>
      <span className="rh-step__icon">{icon}</span>
      <span className="rh-step__body">
        <b>{title}</b>
        <span className="muted small">{sub}</span>
      </span>
      <ChevronRight size={20} className="rh-step__go" />
    </Link>
  );
}

function CourseRow({ deck: d, isInRecall, i }: { deck: CourseMemory; isInRecall: boolean; i: number }) {
  const learned = d.counts.new + d.counts.learning + d.counts.familiar + d.counts.mastered;
  const tally: Record<Level, number> = { none: Math.max(0, d.total - learned), ...d.counts };
  const parts = [...STRONGEST_FIRST, 'none' as const].filter((l) => tally[l]);
  return (
    <li className="rh-course">
      <div className="rh-course__head">
        <CourseMark id={d.id} size="md" />
        <div className="rh-course__titles">
          <h3>
            <Link href={`/openings/${d.id}`} className="tap-link">
              {d.name}
            </Link>
          </h3>
          <span className="muted small">
            {d.counts.mastered} of {d.total} moves in long-term memory
          </span>
        </div>
        {!isInRecall ? (
          <Link href="#courses-in-recall" className="chip chip--out">
            Out of Recall
          </Link>
        ) : d.due ? (
          <Link href={`/recall/session?course=${d.id}`} className="btn btn--primary btn--sm">
            {d.due} due
          </Link>
        ) : (
          <span className="chip chip--done">Caught up</span>
        )}
      </div>
      <span
        className="rh-bar"
        role="img"
        aria-label={`${d.name}: ${tallyWords({ ...tally, weak: 0 })}`}
        style={{ '--i': i } as React.CSSProperties}
      >
        {parts.map((l) => (
          <span key={l} className={`rh-bar__part lvl--${l}`} style={{ flexGrow: tally[l] }} />
        ))}
      </span>
      <ul className="rh-counts" aria-hidden="true">
        {parts.map((l) => (
          <li key={l}>
            <span className={`lvl-dot lvl--${l}`} />
            <b>{tally[l]}</b> {LEVEL_LABEL[l].toLowerCase()}
          </li>
        ))}
      </ul>
    </li>
  );
}

/** The key, as the path a move takes: each level with what it means. */
function Climb({ wide = false }: { wide?: boolean }) {
  return (
    <ol className={`rh-climb${wide ? ' rh-climb--wide' : ''}`}>
      {CLIMB.map((l) => (
        <li key={l}>
          <span className={`lvl-dot lvl--${l}`} aria-hidden="true" />
          <span>
            <b>{LEVEL_LABEL[l]}</b>
            <span className="muted small">{LEVEL_NOTE[l]}</span>
          </span>
        </li>
      ))}
      <li className="rh-climb__miss">
        <span className="lvl-dot lvl--none" aria-hidden="true" />
        <span className="muted small">Miss one and it slips back, and Recall asks it again tomorrow.</span>
      </li>
    </ol>
  );
}
