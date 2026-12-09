import { notFound } from 'next/navigation';
import AdminNav from '@/components/admin/AdminNav';
import { Columns } from '@/components/admin/Charts';
import { AdminTable, Section, fmtDate, fmtMoment, pct, utcDay } from '@/components/admin/parts';
import { Tile } from '@/components/stats/Charts';
import PageHead from '@/components/ui/PageHead';
import { isAdmin, requireAdmin } from '@/lib/admin/access';
import { account, activity, courseProgressRows, deckSummary, gameAccounts, modeTotals, recentSessions } from '@/lib/admin/data';
import { DAYS_SHOWN, LIFECYCLE, MONTH_DAYS, STREAK_DAYS, crownCounts, dailyMoves, learnerStanding, modeLabel, monthStart } from '@/lib/admin/metrics';
import { chapterCrowns } from '@/lib/cards';
import { getOpening, hasOpening } from '@/lib/content';
import { lineBySlug } from '@/lib/course';
import { crownName, type CrownLevel } from '@/lib/crowns';
import { getFun } from '@/lib/fun';
import { SITE_NAME, type Site } from '@/lib/games';
import { dayIn } from '@/lib/progress';
import { fmtDay, shiftDay } from '@/lib/stats';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'User · Admin', robots: { index: false } };

const courseName = (id: string) => (hasOpening(id) ? getOpening(id).name : id);
const chapterName = (openingId: string, slug: string | null) =>
  slug && hasOpening(openingId) ? (lineBySlug(getOpening(openingId), slug)?.name ?? slug) : (slug ?? '');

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
    deckSummary(id, monthStart(today)),
    gameAccounts(id),
    getFun(id),
    chapterCrowns(id, 'UTC'),
  ]);

  const [standing] = learnerStanding([{ id, joined: utcDay(who.joined), lastActive: who.lastActive }], rows, today);
  const movePoints = dailyMoves(rows, today, DAYS_SHOWN).map((d) => ({ label: fmtDay(d.day), value: d.value }));
  const shortDay = (day: string) => fmtDay(day, { day: 'numeric', month: 'short' });
  const crownsIn = (openingId: string) => {
    const counts = crownCounts(crowns, openingId);
    return ([3, 2, 1] as CrownLevel[])
      .filter((l) => counts[l])
      .map((l) => `${counts[l]} ${crownName(l).toLowerCase()}`)
      .join(', ');
  };

  return (
    <main className="pg">
      <PageHead
        title={
          <>
            {who.name}
            {isAdmin(who.id) ? <span className="chip admin-tag admin-tag--admin">Admin</span> : null}
          </>
        }
        lead={`${who.email}${who.emailVerified ? '' : ' (not verified)'} · joined ${fmtDate(utcDay(who.joined))}`}
        back={{ href: withQa ? '/admin/users?qa=1' : '/admin/users', label: 'All users' }}
      >
        <AdminNav />
      </PageHead>
      <div className="page admin">
        <div className="stat-tiles admin-tiles">
          <Tile
            label="State"
            value={<span className={`chip admin-state--${standing.state}`}>{LIFECYCLE[standing.state].label}</span>}
            note={who.lastActive ? `Last active ${fmtDate(who.lastActive)}` : 'Has never practised'}
          />
          <Tile label="Level" value={fun.level.level} note={`${fun.level.name}, ${fun.level.xp.toLocaleString('en-GB')} XP`} />
          <Tile label="Streak" value={standing.streak} note={`${standing.days28} of the last ${MONTH_DAYS} days active`} />
          <Tile label="Last seen" value={who.lastSeen ? fmtDate(utcDay(who.lastSeen)) : 'Never'} note={`${who.signIns} sign-in${who.signIns === 1 ? '' : 's'} on record`} />
          <Tile label="Recall deck" value={deck?.cards ?? 0} note={deck?.cards ? `${deck.due} due now, ${deck.mature} mature, ${deck.lapses} lapses` : 'No cards yet'} />
          <Tile
            label={`Recall, ${MONTH_DAYS} days`}
            value={deck?.answered28 ? pct(deck.remembered28 / deck.answered28) : 'None'}
            note={deck?.answered28 ? `remembered of ${deck.answered28} answered` : 'Nothing answered'}
          />
        </div>

        <Section title="Moves found each day" note={`Last ${DAYS_SHOWN} days, UTC`}>
          <Columns points={movePoints} axis={[shortDay(shiftDay(today, 1 - DAYS_SHOWN)), shortDay(shiftDay(today, -Math.floor(DAYS_SHOWN / 2))), 'Today']} noun={['move', 'Moves']} isLastPartial />
        </Section>

        <div className="admin-pair">
          <Section title="Modes" note="All time">
            {modes.length ? (
              <AdminTable head={['Mode', 'Sessions', 'Found', 'Missed', 'Last']}>
                {modes.map((m) => (
                  <tr key={m.mode}>
                    <th scope="row">{modeLabel(m.mode)}</th>
                    <td>{m.sessions}</td>
                    <td>{m.correct}</td>
                    <td>{m.wrong}</td>
                    <td>{fmtDate(utcDay(m.last))}</td>
                  </tr>
                ))}
              </AdminTable>
            ) : (
              <p className="muted">No sessions yet.</p>
            )}
          </Section>

          <Section title="Courses">
            {courses.length ? (
              <AdminTable head={['Course', 'Chapters learned', 'Crowns', 'Last practised']}>
                {courses.map((c) => (
                  <tr key={c.openingId}>
                    <th scope="row">{courseName(c.openingId)}</th>
                    <td>
                      {c.learned}
                      {hasOpening(c.openingId) ? ` of ${getOpening(c.openingId).lines.length}` : ''}
                    </td>
                    <td>{crownsIn(c.openingId)}</td>
                    <td>{fmtDate(utcDay(c.lastPractised))}</td>
                  </tr>
                ))}
              </AdminTable>
            ) : (
              <p className="muted">No course started.</p>
            )}
          </Section>
        </div>

        {games.length ? (
          <Section title="Linked games">
            <AdminTable head={['Site', 'Username', 'Games stored', 'Last import']}>
              {games.map((g) => (
                <tr key={g.site}>
                  <th scope="row">{SITE_NAME[g.site as Site] ?? g.site}</th>
                  <td>{g.username}</td>
                  <td>{g.games}</td>
                  <td>{g.importedAt ? fmtMoment(g.importedAt) : ''}</td>
                </tr>
              ))}
            </AdminTable>
          </Section>
        ) : null}

        <Section title="Recent sessions" note={`The last ${recent.length}, UTC`}>
          {recent.length ? (
            <AdminTable head={['When', 'Mode', 'Course', 'Chapter', 'Found', 'Missed', 'Hints']}>
              {recent.map((s) => (
                <tr key={`${s.at.toISOString()}-${s.mode}-${s.slug}`}>
                  <th scope="row">{fmtMoment(s.at)}</th>
                  <td>{modeLabel(s.mode)}</td>
                  <td>{courseName(s.openingId)}</td>
                  <td>{chapterName(s.openingId, s.slug)}</td>
                  <td>{s.correct}</td>
                  <td>{s.wrong}</td>
                  <td>{s.hints || ''}</td>
                </tr>
              ))}
            </AdminTable>
          ) : (
            <p className="muted">No sessions yet.</p>
          )}
        </Section>
      </div>
    </main>
  );
}
