import { signOut } from '@/app/auth-actions';
import Link from 'next/link';
import Mascot from '@/components/mascot/Mascot';
import CourseMark from '@/components/ui/CourseMark';
import PageHead from '@/components/ui/PageHead';
import ActivityList from '@/components/stats/ActivityList';
import WeekStrip from '@/components/ui/WeekStrip';
import { Board, Book, Flame, Target } from '@/components/ui/icons';
import { courseCard, courses } from '@/lib/catalog';
import { deckCourses } from '@/lib/cards';
import { getDueToday, getHeldToday, getToday } from '@/lib/daily';
import { getFun } from '@/lib/fun';
import { getMascot } from '@/lib/mascotChoice';
import { mascotById, stageFor } from '@/lib/mascots';
import { sampleClips } from '@/lib/narration';
import { brianOnly } from '@/lib/speech';
import { dayIn, getPausedCourses, getProgress, getPulse, getSettings, getTotals, learnerTimezone } from '@/lib/progress';
import { dueByCourse } from '@/lib/round';
import { requirePageUser } from '@/lib/session';
import { dayActivity, emptyActivity } from '@/lib/stats';
import { practiceByMode } from '@/lib/statsData';
import { dayProgress, dayStatus } from '@/lib/today';
import DailyCourses from './DailyCourses';
import SettingsForm from './SettingsForm';
import '../../activity.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Profile' };

export default async function ProfilePage() {
  const user = await requirePageUser('/profile');
  const today = dayIn(await learnerTimezone());
  const [totals, pulse, settings, progress, mascotId, fun, todayRows, { input }, inDeck, paused, due, held] = await Promise.all([
    getTotals(user.id),
    getPulse(user.id),
    getSettings(user.id),
    getProgress(user.id),
    getMascot(user.id).catch(() => null),
    getFun(user.id),
    practiceByMode(user.id, today, 1),
    getToday(user.id),
    deckCourses(user.id),
    getPausedCourses(user.id),
    getDueToday(user.id),
    getHeldToday(user.id),
  ]);
  const dueIn = dueByCourse(due);
  const heldIn = dueByCourse(held);
  const planProgress = dayProgress(input);
  const activity = dayActivity(todayRows)[0] ?? emptyActivity(today);
  const mascot = mascotById(mascotId);
  const started = courses()
    .map((o) => courseCard(o, progress.get(o.id)))
    .filter((c) => c.progress.done > 0);
  const accuracy = totals.moves + totals.mistakes ? Math.round((totals.moves / (totals.moves + totals.mistakes)) * 100) : null;

  const initial = (user.name || user.email).slice(0, 1).toUpperCase();

  return (
    <main className="pg">
      <PageHead
        title={user.name}
        lead={user.email}
        narrow
        aside={
          mascot ? (
            <Link
              href="/mascot"
              className={`profile-mascot mascot-disc mascot-disc--${mascot.id}`}
              aria-label={`${mascot.name}, your companion`}
            >
              <Mascot id={mascot.id} stage={stageFor(fun.level.level)} size="lg" />
            </Link>
          ) : (
            <span className="profile-mascot profile-mascot--initial" aria-hidden="true">
              {initial}
            </span>
          )
        }
        actions={
          <>
            <Link href="/mascot" className="btn btn--ghost">
              {mascot ? `${mascot.name}, ${mascot.kind}: change` : 'Pick a companion'}
            </Link>
            <form action={signOut}>
              <button className="btn btn--ghost" type="submit">
                Sign out
              </button>
            </form>
          </>
        }
      />

      <div className="page page--narrow profile">
        <section className="profile-figs" aria-label="Totals">
          <div className="profile-fig">
            <b className="profile-fig__value profile-fig__value--streak">
              <Flame size={22} /> {pulse.streak}
            </b>
            <span>day streak</span>
          </div>
          <div className="profile-fig">
            <b className="profile-fig__value">{totals.moves}</b>
            <span>moves played</span>
          </div>
          <div className="profile-fig">
            <b className="profile-fig__value">{accuracy === null ? 'None yet' : `${accuracy}%`}</b>
            <span>first-try accuracy</span>
          </div>
          <div className="profile-fig">
            <b className="profile-fig__value">{totals.days}</b>
            <span>days practised</span>
          </div>
        </section>

        <section className="section day-today" aria-labelledby="today-title">
          <div className="day-today__head">
            <h2 id="today-title">Today</h2>
            <span className="muted small">
              {new Date(`${today}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}
            </span>
          </div>
          {planProgress.total ? (
            <div className="day-today__goal">
              <div className="bar bar--thin bar--gold" role="img" aria-label={`Today’s plan: ${dayStatus(planProgress)}`}>
                <span style={{ width: `${(planProgress.ticked / planProgress.total) * 100}%` }} />
              </div>
              <span className="small">
                <Link href="/" className="tap-link">
                  Today’s plan
                </Link>
                : {dayStatus(planProgress)} · <b>{pulse.today}</b> {pulse.today === 1 ? 'move' : 'moves'} found
              </span>
            </div>
          ) : null}
          <ActivityList activity={activity} empty="Nothing yet today. Play a chapter or clear your Recall cards and it shows up here." />
          <div className="day-today__foot">
            <WeekStrip week={pulse.week} />
            <Link href="/stats#day" className="small tap-link">
              Every day in Stats
            </Link>
          </div>
        </section>

        {started.length ? (
          <section className="section">
            <h2>Courses</h2>
            <ul className="rows">
              {started.map((c) => (
                <li key={c.summary.id} className="profile-course">
                  <CourseMark id={c.summary.id} />
                  <Link href={`/openings/${c.summary.id}`} className="tap-link">
                    {c.summary.name}
                  </Link>
                  <div className="bar bar--thin" aria-hidden="true">
                    <span style={{ width: `${c.progress.pct}%` }} />
                  </div>
                  <b>{c.progress.pct}%</b>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="section">
          <h2>Your progress</h2>
          <ul className="ways">
            <li>
              <Link href="/stats" className="way">
                <span className="way__icon way__icon--blue">
                  <Target size={20} />
                </span>
                <span>
                  <b>Stats</b>
                  <span className="muted small">Moves found, accuracy, memory health and your weakest positions</span>
                </span>
              </Link>
            </li>
            <li>
              <Link href="/achievements" className="way">
                <span className="way__icon way__icon--gold">
                  <Flame size={20} />
                </span>
                <span>
                  <b>Achievements</b>
                  <span className="muted small">Badges for streaks, milestones and personal bests</span>
                </span>
              </Link>
            </li>
            <li>
              <Link href="/repertoire" className="way">
                <span className="way__icon way__icon--green">
                  <Book size={20} />
                </span>
                <span>
                  <b>Repertoire</b>
                  <span className="muted small">Every move your courses teach, as a tree, with how well you know each one</span>
                </span>
              </Link>
            </li>
            <li>
              <Link href="/games" className="way">
                <span className="way__icon way__icon--purple">
                  <Board size={20} />
                </span>
                <span>
                  <b>Your games</b>
                  <span className="muted small">Import from Lichess or Chess.com and see where you left your prep</span>
                </span>
              </Link>
            </li>
          </ul>
        </section>

        <section className="section">
          <h2>Settings</h2>
          <SettingsForm
            initial={settings}
            samples={sampleClips()}
            brianOnly={brianOnly().flatMap((id) => courses().find((o) => o.id === id)?.name ?? [])}
            dailyCourses={
              inDeck.length ? (
                <DailyCourses
                  courses={inDeck.map((o) => ({ id: o.id, name: o.name, isPaused: paused.has(o.id), due: (paused.has(o.id) ? heldIn : dueIn).get(o.id) ?? 0 }))}
                />
              ) : null
            }
          />
        </section>
      </div>
    </main>
  );
}
