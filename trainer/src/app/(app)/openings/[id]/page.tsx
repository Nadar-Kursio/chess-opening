import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Book, Check, Play, Retry, Shuffle, Swords, Target, Trap } from '@/components/ui/icons';
import { courseCard, sideLabel } from '@/lib/catalog';
import { getCatalog, getClub, getOpening, hasOpening } from '@/lib/content';
import { STEP_INFO, STEP_KINDS, punishQuestions, sidesTaught, stepDone, variationOf } from '@/lib/course';
import { courseMap, mapLines } from '@/lib/courseMap';
import { courseMemory, syncDeck } from '@/lib/cards';
import { coverIndex } from '@/lib/cover';
import { getProgress, learnerTimezone } from '@/lib/progress';
import { clubIndex } from '@/lib/repertoire';
import { requirePageUser } from '@/lib/session';
import { movedPiece } from '@/lib/today';
import { trapChip, trapView } from '@/lib/traps';
import Overview from '@/components/lesson/Overview';
import Crown from '@/components/ui/Crown';
import CrownHelp, { type CrownAbout } from '@/components/ui/CrownHelp';
import { crownSummary, crownView, memoryLine, type CrownLevel } from '@/lib/crowns';
import { dayName } from '@/lib/dueDays';
import '@/app/crowns.css';
import CourseMap, { type ChapterView } from './CourseMap';
import ResetCourse from './ResetCourse';
import { SectionNav, SectionPanels, type SectionTab } from './Sections';
import Sidelines from './Sidelines';
import Traps from './Traps';
import '@/app/traps.css';
import '@/app/sidelines.css';
import '@/app/course.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: PageProps<'/openings/[id]'>) {
  const { id } = await params;
  return { title: hasOpening(id) ? getOpening(id).name : 'Opening' };
}

const chair = (side: 'white' | 'black') => (side === 'white' ? 'White' : 'Black');

export default async function CoursePage({ params }: PageProps<'/openings/[id]'>) {
  const { id } = await params;
  if (!hasOpening(id)) notFound();
  const user = await requirePageUser(`/openings/${id}`);
  const op = getOpening(id);
  const summary = getCatalog().openings.find((o) => o.id === id)!;
  const [progress, tz] = await Promise.all([getProgress(user.id), learnerTimezone(), syncDeck(user.id)]);
  const byLine = progress.get(id) ?? new Map();
  const learned = new Set([...byLine.values()].filter((l) => l.learned_at).map((l) => l.line_slug));
  const now = new Date();
  const { due, chapters: memory } = await courseMemory(user.id, id, tz, learned, now);
  const { progress: p, chapters: chs, hero } = courseCard(summary, byLine);
  const sides = sidesTaught(op);
  const club = getClub(id);
  const punish = punishQuestions(op, op.orientation).length;
  const games = getCatalog().games.filter((g) => g.op === id);
  const sidelines = op.sidelines;
  const crowns = chs.map((ch) => memory.get(ch.slug)!);
  const crownSum = crownSummary(crowns);
  const memoryNow = memoryLine(crownSum);
  const traps = (op.traps ?? []).map((t) => trapView(op, t, getOpening(t.id), progress.get(t.id) ?? new Map(), byLine));
  const parents = (op.partOf ?? []).filter(hasOpening).map((pid) => ({ id: pid, name: getOpening(pid).name }));
  const recallHref = `/recall/session?course=${id}`;
  const asSide = (s: 'white' | 'black') => (sides.length > 1 ? ` as ${chair(s)}` : '');

  const chapterViews: ChapterView[] = chs.map((ch) => {
    const lp = byLine.get(ch.slug);
    const line = op.lines[ch.index];
    const firstGap = STEP_KINDS.find((k) => !stepDone(lp, k));
    const crown = crownView(memory.get(ch.slug)!, tz, now);
    const href = (k: string) => `/openings/${id}/${ch.slug}/${k}`;
    return {
      index: ch.index,
      name: ch.name,
      note: ch.note,
      meta: [ch.side !== op.orientation ? `Taught as ${chair(ch.side)}` : null, ch.tier, `${ch.yourMoves} moves`]
        .filter(Boolean)
        .join(' · '),
      steps: STEP_KINDS.map((k) => ({
        label: STEP_INFO[k].label,
        href: href(k),
        done: stepDone(lp, k),
        next: k === firstGap,
        score: k === 'quiz' && lp?.quiz_best != null ? `${lp.quiz_best}%` : undefined,
      })),
      go: firstGap
        ? { label: `${STEP_INFO[firstGap].label} this chapter`, href: href(firstGap) }
        : { label: 'Drill it again', href: href('drill') },
      crown,
      crownAbout: {
        subject: `Chapter ${ch.index + 1}: ${ch.name}`,
        marks: crown.level ? { [crown.level]: 'This chapter' } : { 0: 'No crown yet.' },
        lines: [crown.due ?? crown.next, crown.progress].filter((s): s is string => !!s),
      },
      recallHref,
      progress: lp?.clean_runs ? [`${lp.clean_runs} clean run${lp.clean_runs === 1 ? '' : 's'}`] : [],
      traps: traps.filter((t) => t.trap.chapter === ch.slug).map((t) => ({ id: t.trap.id, label: trapChip(t.trap), group: t.trap.group })),
      point: line.plan?.point ?? null,
      record: line.record ?? null,
    };
  });
  const nextCheck = Math.min(...crowns.flatMap((c) => (c.next === null ? [] : [c.next])));
  const courseCrown: CrownAbout = {
    subject: op.name,
    marks: Object.fromEntries(
      crownSum.byLevel.flatMap((n, level) =>
        n ? [[level, level ? `${n} chapter${n === 1 ? '' : 's'}` : `Not crowned yet: ${n} chapter${n === 1 ? '' : 's'}.`]] : [],
      ),
    ),
    lines: [
      due ? `${due} move${due === 1 ? '' : 's'} due in Recall today.` : Number.isFinite(nextCheck) ? `Next check ${dayName(nextCheck, tz, now).phrase}.` : null,
    ].filter((s): s is string => !!s),
  };
  const bestCrown = Math.max(...crowns.map((c) => c.level)) as CrownLevel;
  const nextIndex = p.next ? chs.findIndex((ch) => ch.slug === p.next!.slug) : 0;

  const primary = p.next
    ? {
        href: `/openings/${id}/${p.next.slug}/${p.next.step}`,
        label: `${p.done ? 'Continue' : 'Start'}: ${STEP_INFO[p.next.step].label}`,
        sub: `Chapter ${nextIndex + 1}, ${p.next.name}`,
      }
    : due
      ? { href: recallHref, label: `Recall ${due} due`, sub: 'Moves from this course that are fading' }
      : club
        ? { href: `/play/spar/${id}?side=${sides[0]}`, label: 'Spar a club opponent', sub: 'Stay in your prep as long as you can' }
        : { href: `/openings/${id}/practice?side=${sides[0]}`, label: 'Free practice', sub: 'The opponent picks any line the course covers' };

  const tabs: SectionTab[] = [
    { id: 'map', label: 'Map' },
    { id: 'idea', label: 'The idea' },
    ...(traps.length ? [{ id: 'traps', label: 'Traps', count: traps.length }] : []),
    ...(sidelines ? [{ id: 'leave', label: 'When they leave' }] : []),
    ...(games.length ? [{ id: 'games', label: 'Model games', count: games.length }] : []),
    { id: 'practice', label: 'Practice' },
  ];

  const ways = [
    ...sides.map((s) => ({
      href: `/openings/${id}/practice?side=${s}`,
      icon: <Swords size={20} />,
      title: `Free practice${asSide(s)}`,
      text: 'The opponent picks any line the course covers. Unscored.',
    })),
    ...(club
      ? sides.map((s) => ({
          href: `/play/spar/${id}?side=${s}`,
          icon: <Target size={20} />,
          title: `Spar a club opponent${asSide(s)}`,
          text: 'They play what club players play. Stay in your prep as long as you can.',
        }))
      : []),
    { href: `/openings/${id}/shuffle`, icon: <Shuffle size={20} />, title: 'Drill shuffle', text: 'A random chapter, from memory.' },
    ...(punish
      ? [{ href: `/openings/${id}/punish`, icon: <Trap size={20} />, title: `Punish the blunder (${punish})`, text: 'Your opponent errs. Find the refutation.' }]
      : []),
    {
      href: due ? recallHref : '/recall',
      icon: <Retry size={20} />,
      title: `Recall${due ? ` (${due} due)` : ''}`,
      text: due ? 'This course’s moves that are fading, before you forget them.' : 'Nothing due. Learned moves come back here.',
    },
    {
      href: `/repertoire/${id}`,
      icon: <Book size={20} />,
      title: 'Explore the tree',
      text: 'Every move the course teaches, with how well you know each one.',
    },
  ];

  const panels: Record<string, React.ReactNode> = {
    map: (
      <section className="course-section" aria-labelledby="course-map-title">
        <div className="course-section__head">
          <h2 id="course-map-title">The map</h2>
          <p className="muted">Where the chapters part. Pick any move to see it on the board, or a chapter to see where it goes.</p>
        </div>
        <CourseMap
          map={courseMap(op, club ? clubIndex(club) : null)}
          lines={mapLines(op)}
          chapters={chapterViews}
          initial={Math.max(0, nextIndex)}
          hasLeave={!!sidelines}
          explore={`/repertoire/${id}`}
          orientation={op.orientation}
        />
        {club ? (
          <p className="course-source">
            Club games: {club.source}, players rated {club.elo[0]} to {club.elo[1]}, no bullet. Each share is of the games reaching
            the position before that move.
          </p>
        ) : null}
        <ResetCourse openingId={id} />
      </section>
    ),
    idea: <Overview op={{ orientation: op.orientation, theory: op.theory, progression: op.progression, lesson: op.lesson }} />,
    traps: traps.length ? <Traps traps={traps} orientation={op.orientation} chapterOf={(slug) => chs.find((ch) => ch.slug === slug)} /> : null,
    leave: sidelines ? (
      <Sidelines
        openingId={id}
        orientation={op.orientation}
        source={sidelines.source}
        scanned={sidelines.scanned}
        games={sidelines.games}
        elo={sidelines.elo}
        depth={sidelines.depth}
        moments={sidelines.moments}
        coverage={sidelines.coverage}
        // The lessons stay on the server: the page only needs what the rows show.
        items={sidelines.items.map(({ line, ...row }) => ({ ...row, variation: line ? variationOf(op, line.plies[(line.start ?? 0) + 1]?.nm) : null }))}
        chapters={chs.map((ch) => ({ slug: ch.slug, name: ch.name, index: ch.index }))}
        learned={[...learned]}
        drilled={[...byLine.values()].filter((l) => l.drilled_at).map((l) => l.line_slug)}
        traps={Object.fromEntries((op.traps ?? []).map((t) => [t.id, { name: t.name, group: t.group }]))}
      />
    ) : null,
    games: games.length ? (
      <section className="course-section" aria-labelledby="course-games-title">
        <div className="course-section__head">
          <h2 id="course-games-title">Model games</h2>
          <p className="muted">Master games in this opening, annotated. Play along and guess the moves.</p>
        </div>
        <ul className="course-ways">
          {games.map((g) => (
            <li key={g.id}>
              <Link href={`/openings/${id}/games/${g.id}`} className="course-way">
                <span className="course-way__icon">
                  <Book size={20} />
                </span>
                <span className="course-way__text">
                  <b>{g.name.split(': ')[0]}</b>
                  {g.name.includes(': ') ? <span className="muted">{g.name.slice(g.name.indexOf(': ') + 2)}</span> : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    ) : null,
    practice: (
      <section className="course-section" aria-labelledby="course-practice-title">
        <div className="course-section__head">
          <h2 id="course-practice-title">Ways to practise</h2>
          <p className="muted">Play the whole course, keep it remembered, or walk through every move it teaches.</p>
        </div>
        <ul className="course-ways">
          {ways.map((w) => (
            <li key={w.href}>
              <Link href={w.href} className="course-way">
                <span className="course-way__icon">{w.icon}</span>
                <span className="course-way__text">
                  <b>{w.title}</b>
                  <span className="muted">{w.text}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    ),
  };

  return (
    <main className="course" data-cover={coverIndex(id)}>
      <header className="course-band">
        <span className={`course-band__glyph glyph--${movedPiece(hero.san)}`} aria-hidden="true" />
        <div className="course-band__inner">
          <div className="course-band__body">
            <Link href="/" className="course-band__back">
              ← All openings
            </Link>
            {parents.map((parent) => (
              <Link key={parent.id} href={`/openings/${parent.id}?tab=traps#trap-${id}`} className="course-band__parent">
                <Trap size={16} /> Part of your {parent.name} repertoire
              </Link>
            ))}
            <h1 className="course-band__title">{op.name}</h1>
            <p className="course-band__lead">{op.tagline}</p>
            <p className="course-band__meta">
              <span className="course-band__side">
                <img src={`/pieces/${op.orientation === 'white' ? 'w' : 'b'}P.svg`} alt="" />
                {sideLabel(op.orientation)}
              </span>
              <span>{op.eco}</span>
              <span>{op.level}</span>
            </p>
          </div>
          <div className="course-band__side-col">
            <div className="course-band__progress">
              <div className="course-band__nums">
                <b>{p.pct}%</b>
                <span>
                  {p.done} of {p.total} steps done
                </span>
              </div>
              <div className="course-band__bar" role="progressbar" aria-label="Course progress" aria-valuenow={p.pct} aria-valuemin={0} aria-valuemax={100}>
                <span style={{ width: `${p.pct}%` }} />
              </div>
              {memoryNow ? (
                <div className="course-band__memory">
                  <CrownHelp about={courseCrown} label={`${memoryNow}. How crowns work`}>
                    <Crown level={bestCrown} size="sm" />
                    <span>{memoryNow}</span>
                  </CrownHelp>
                  {crownSum.overdue ? (
                    <Link href={recallHref} className="course-band__fading">
                      {due} move{due === 1 ? '' : 's'} due: recall {due === 1 ? 'it' : 'them'}
                      {crownSum.byLevel[0] < crownSum.chapters ? ' to keep your crowns' : ''}
                    </Link>
                  ) : null}
                </div>
              ) : null}
            </div>
            {!p.next ? (
              <span className="course-band__done">
                <Check size={18} /> Course complete
              </span>
            ) : null}
            <Link href={primary.href} className="course-band__go">
              <span className="course-band__go-label">
                <Play size={18} /> {primary.label}
              </span>
              <span className="course-band__go-sub">{primary.sub}</span>
            </Link>
          </div>
        </div>
        <div className="course-band__inner course-band__inner--nav">
          <SectionNav tabs={tabs} />
        </div>
      </header>
      <div className="course-body">
        <SectionPanels tabs={tabs} panels={panels} />
      </div>
    </main>
  );
}
