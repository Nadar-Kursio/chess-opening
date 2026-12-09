import { notFound } from 'next/navigation';
import AdminNav from '@/components/admin/AdminNav';
import { Columns } from '@/components/admin/Charts';
import { Section, Tile, fmtDate, pct } from '@/components/admin/parts';
import PageHead from '@/components/ui/PageHead';
import { requireAdmin } from '@/lib/admin/access';
import { account, activity, courseProgressRows, deckSummary, gameAccounts, modeTotals, recentSessions } from '@/lib/admin/data';
import { LIFECYCLE_LABEL, activeByDay, currentStreak, lastDays, lifecycle, modeLabel } from '@/lib/admin/metrics';
import { chapterCrowns } from '@/lib/cards';
import { getOpening, hasOpening } from '@/lib/content';
import { lineBySlug } from '@/lib/course';
import { crownName, type CrownLevel } from '@/lib/crowns';
import { getFun } from '@/lib/fun';
import { SITE_NAME, type Site } from '@/lib/games';
import { dayIn } from '@/lib/progress';
import { shiftDay } from '@/lib/stats';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'User · Admin', robots: { index: false } };

const DAYS_SHOWN = 90;
const STREAK_DAYS = 366;

const courseName = (id: string) => (hasOpening(id) ? getOpening(id).name : id);

export default async function AdminUser({ params, searchParams }: PageProps<'/admin/users/[id]'>) {
  const { id } = await params;
  await requireAdmin(`/admin/users/${encodeURIComponent(id)}`);
  const withQa = (await searchParams).qa === '1';
  const who = await account(id);
  if (!who) notFound();
  const today = dayIn('UTC');
  const [rows, modes, recent, courses, deck, games, fun, crowns] = await Promise.all([
    activity({ withQa: true, userId: id, since: shiftDay(today, 1 - STREAK_DAYS) }),
    modeTotals(id),
    recentSessions(id),
    courseProgressRows(id),
    deckSummary(id),
    gameAccounts(id),
    getFun(id),
    chapterCrowns(id, 'UTC'),
  ]);

  const days = new Set(activeByDay(rows).keys());
  const lastActive = [...days].sort().at(-1) ?? null;
  const joined = dayIn('UTC', who.joined);
  const state = lifecycle({ joined, lastActive }, today);
  const movesByDay = new Map<string, number>();
  for (const r of rows) movesByDay.set(r.day, (movesByDay.get(r.day) ?? 0) + r.moves);
  const moveDays = lastDays(today, DAYS_SHOWN).map((day) => ({ day, value: movesByDay.get(day) ?? 0 }));
  const days28 = [...days].filter((d) => d > shiftDay(today, -28)).length;
  const crownsIn = (openingId: string) => {
    const tally: Record<CrownLevel, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
    for (const [key, level] of Object.entries(crowns)) if (key.startsWith(`${openingId}/`)) tally[level]++;
    return ([3, 2, 1] as CrownLevel[]).filter((l) => tally[l]).map((l) => `${tally[l]} ${crownName(l).toLowerCase()}`).join(', ');
  };

  return (
    <main className="pg">
      <PageHead
        title={who.name}
        lead={`${who.email}${who.emailVerified ? '' : ' (not verified)'} · joined ${fmtDate(who.joined)}`}
        back={{ href: withQa ? '/admin/users?qa=1' : '/admin/users', label: 'All users' }}
      >
        <AdminNav />
      </PageHead>
      <div className="page admin">
        <div className="stat-tiles admin-tiles">
          <Tile label="State" value={<span className={`admin-state admin-state--${state}`}>{LIFECYCLE_LABEL[state]}</span>} note={lastActive ? `Last practised ${fmtDate(lastActive)}` : 'Has never practised'} />
          <Tile label="Level" value={fun.level.level} note={`${fun.level.name}, ${fun.level.xp.toLocaleString('en-GB')} XP`} />
          <Tile label="Streak" value={currentStreak(days, today)} note={`${days28} of the last 28 days active`} />
          <Tile label="Last seen" value={who.lastSeen ? fmtDate(who.lastSeen) : 'Never'} note={`${who.signIns} sign-in${who.signIns === 1 ? '' : 's'} on record`} />
          <Tile
            label="Recall deck"
            value={deck?.cards ?? 0}
            note={deck?.cards ? `${deck.due} due now, ${deck.mature} mature, ${deck.lapses} lapses` : 'No cards yet'}
          />
          <Tile
            label="Recall, 28 days"
            value={deck?.answered28 ? pct(deck.remembered28 / deck.answered28) : 'None'}
            note={deck?.answered28 ? `remembered of ${deck.answered28} answered` : 'Nothing answered'}
          />
        </div>

        <Section title="Moves found each day" note={`Last ${DAYS_SHOWN} days, UTC`}>
          <Columns points={moveDays} period="day" noun={['move', 'Moves']} />
        </Section>

        <div className="admin-pair">
          <Section title="Modes" note="All time">
            {modes.length ? (
              <div className="admin-scroll">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th scope="col">Mode</th>
                      <th scope="col">Sessions</th>
                      <th scope="col">Found</th>
                      <th scope="col">Missed</th>
                      <th scope="col">Last</th>
                    </tr>
                  </thead>
                  <tbody>
                    {modes.map((m) => (
                      <tr key={m.mode}>
                        <th scope="row">{modeLabel(m.mode)}</th>
                        <td>{m.sessions}</td>
                        <td>{m.correct}</td>
                        <td>{m.wrong}</td>
                        <td>{fmtDate(m.last)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted">No sessions yet.</p>
            )}
          </Section>

          <Section title="Courses">
            {courses.length ? (
              <div className="admin-scroll">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th scope="col">Course</th>
                      <th scope="col">Chapters learned</th>
                      <th scope="col">Crowns</th>
                      <th scope="col">Last practised</th>
                    </tr>
                  </thead>
                  <tbody>
                    {courses.map((c) => (
                      <tr key={c.openingId}>
                        <th scope="row">{courseName(c.openingId)}</th>
                        <td>
                          {c.learned}
                          {hasOpening(c.openingId) ? ` of ${getOpening(c.openingId).lines.length}` : ''}
                        </td>
                        <td>{crownsIn(c.openingId)}</td>
                        <td>{fmtDate(c.lastPractised)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted">No course started.</p>
            )}
          </Section>
        </div>

        {games.length ? (
          <Section title="Linked games">
            <div className="admin-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th scope="col">Site</th>
                    <th scope="col">Username</th>
                    <th scope="col">Games stored</th>
                    <th scope="col">Last import</th>
                  </tr>
                </thead>
                <tbody>
                  {games.map((g) => (
                    <tr key={g.site}>
                      <th scope="row">{SITE_NAME[g.site as Site] ?? g.site}</th>
                      <td>{g.username}</td>
                      <td>{g.games}</td>
                      <td>{g.importedAt ? fmtDate(g.importedAt, true) : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        ) : null}

        <Section title="Recent sessions" note={`The last ${recent.length}, UTC`}>
          {recent.length ? (
            <div className="admin-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th scope="col">When</th>
                    <th scope="col">Mode</th>
                    <th scope="col">Course</th>
                    <th scope="col">Chapter</th>
                    <th scope="col">Found</th>
                    <th scope="col">Missed</th>
                    <th scope="col">Hints</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((s, i) => (
                    <tr key={i}>
                      <th scope="row">{fmtDate(s.at, true)}</th>
                      <td>{modeLabel(s.mode)}</td>
                      <td>{courseName(s.openingId)}</td>
                      <td>{s.slug && hasOpening(s.openingId) ? (lineBySlug(getOpening(s.openingId), s.slug)?.name ?? s.slug) : (s.slug ?? '')}</td>
                      <td>{s.correct}</td>
                      <td>{s.wrong}</td>
                      <td>{s.hints || ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted">No sessions yet.</p>
          )}
        </Section>
      </div>
    </main>
  );
}
