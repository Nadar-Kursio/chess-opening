import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Book, Check, Shuffle, Swords, Target, Trap } from '@/components/ui/icons';
import { courseCard, sideLabel } from '@/lib/catalog';
import { getCatalog, getClub, getOpening, hasOpening } from '@/lib/content';
import { STEP_INFO, STEP_KINDS, lessonTitle, punishQuestions, sidelineName, sidesTaught, stepDone, variationOf } from '@/lib/course';
import { chapterOnMap, chapterStarts, courseMap, mapLines } from '@/lib/courseMap';
import { courseMemory, syncDeck } from '@/lib/cards';
import { coverIndex } from '@/lib/cover';
import { getDueToday, getHeldToday, getRecallDay } from '@/lib/daily';
import { getPausedCourses, getPausedLessons, getProgress, learnerTimezone } from '@/lib/progress';
import { chapterDue } from '@/lib/recall';
import { clubIndex } from '@/lib/repertoire';
import { requirePageUser } from '@/lib/session';
import { movedPiece, partMinutes } from '@/lib/today';
import { trapChip, trapView } from '@/lib/traps';
import Overview from '@/components/lesson/Overview';
import Crown from '@/components/ui/Crown';
import CrownHelp, { type CrownAbout } from '@/components/ui/CrownHelp';
import RecallSwitch from '@/components/ui/RecallSwitch';
import { crownSummary, crownView, memoryLine, type CrownLevel } from '@/lib/crowns';
import { dayName } from '@/lib/dueDays';
import {
  checkpointAsks,
  checkpointDone,
  checkpointHref,
  isInParts,
  lessonDays,
  lessonDone,
  partAction,
  partChapters,
  partPhrase,
  partStatus,
  taskCountWords,
  unitCheckpointStatus,
  unitName,
  type PartProgress,
  type UnitProgress,
} from '@/lib/units';
import '@/app/crowns.css';
import CourseMap, { type ChapterView } from './CourseMap';
import Path, { type KeepGoing, type PathPart, type PathUnit, type UpNext } from './Path';
import ResetCourse from './ResetCourse';
import { SectionNav, SectionPanels, type SectionTab } from './Sections';
import Sidelines from './Sidelines';
import Traps from './Traps';
import '@/app/traps.css';
import '@/app/sidelines.css';
import '@/app/course.css';
import '@/app/pause.css';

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
  const tz = await learnerTimezone();
  await syncDeck(user.id);
  const [progress, { round }, dueToday, held, paused, pausedLessons] = await Promise.all([
    getProgress(user.id),
    getRecallDay(user.id),
    getDueToday(user.id),
    getHeldToday(user.id),
    getPausedCourses(user.id),
    getPausedLessons(user.id),
  ]);
  const isPaused = paused.has(id);
  const pausedSlugs = pausedLessons.get(id) ?? new Set<string>();
  const days = lessonDays(tz);
  const byLine = progress.get(id) ?? new Map();
  const learned = new Set([...byLine.values()].filter((l) => l.learned_at).map((l) => l.line_slug));
  const now = new Date();
  // A course out of Recall counts its own due moves, so its page can still recall them: its own round and each chapter's.
  const { due, chapters: memory } = await courseMemory(user.id, id, tz, learned, { due: isPaused ? held : dueToday, held }, now);
  const { progress: p, chapters: chs, hero } = courseCard(summary, byLine, days);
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
      number: ch.number,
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
        subject: `Chapter ${ch.number}: ${ch.name}`,
        marks: crown.level ? { [crown.level]: 'This chapter' } : { 0: 'No crown yet.' },
        lines: [crown.goal, crown.when, crown.progress].filter((s): s is string => !!s),
      },
      recallHref: `${recallHref}&chapter=${ch.slug}`,
      progress: lp?.clean_runs ? [`${lp.clean_runs} clean run${lp.clean_runs === 1 ? '' : 's'}`] : [],
      traps: traps.filter((t) => t.trap.chapter === ch.slug).map((t) => ({ id: t.trap.id, label: trapChip(t.trap), group: t.trap.group })),
      point: line.plan?.point ?? null,
      record: line.record ?? null,
      recall: learned.has(ch.slug) ? { openingId: id, slug: ch.slug, name: lessonTitle(op, ch.slug)!, isInRecall: !pausedSlugs.has(ch.slug), isCourseOut: isPaused } : null,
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
      isPaused
        ? 'Out of daily Recall.'
        : due
          ? `${due} move${due === 1 ? '' : 's'} due.`
          : Number.isFinite(nextCheck)
            ? `Next check ${dayName(nextCheck, tz, now).phrase}.`
            : null,
    ].filter((s): s is string => !!s),
  };
  const bestCrown = Math.max(...crowns.map((c) => c.level)) as CrownLevel;
  const next = p.next;
  const nextIndex = next ? chs.findIndex((ch) => ch.slug === next.slug) : 0;

  const afterCourse = due
    ? { href: recallHref, label: `Recall ${due} due`, sub: 'Moves from this course that are fading, before you forget them.' }
    : club
      ? { href: `/play/spar/${id}?side=${sides[0]}`, label: 'Spar a club opponent', sub: 'They play what club players play. Stay in your prep as long as you can.' }
      : { href: `/openings/${id}/practice?side=${sides[0]}`, label: 'Free practice', sub: 'The opponent picks any line the course covers.' };

  const map = courseMap(op, club ? clubIndex(club) : null);
  const starts = chapterStarts(map);
  const share = (n: number) => (n > 0 && n < 1 ? 'under 1%' : `${Math.round(n)}%`);
  const startOf = (index: number) => {
    const s = starts.get(index);
    return s ? `After ${s.label}${s.club !== null ? `, ${share(s.club)}` : ''}` : null;
  };
  const boardOf = (index: number) => {
    const line = op.lines[index];
    const at = line.plies[starts.get(index)?.ply ?? line.plies.length - 1];
    return { fen: at.fen, flipped: chs[index].side === 'black', last: { from: at.from, to: at.to } };
  };
  const unitWith = (slug: string) => p.units.find((w) => w.unit.chapters.some((ch) => ch.slug === slug))!;

  const pathUnits: PathUnit[] = p.units.map((w) => {
    const u = w.unit;
    const total = u.chapters.length;
    const partView = (s: PartProgress): PathPart => {
      const partHref = checkpointHref(id, s.part);
      const action = partAction(w, s, next);
      return {
        number: s.part.number,
        // A passed part has nothing left to ask.
        href: s.state === 'passed' ? null : partHref,
        meta:
          s.state === 'passed'
            ? partChapters(s.part)
            : [partChapters(s.part), s.isPartlyPassed ? taskCountWords(s.count) : null, `about\u00a0${partMinutes(s.part, byLine)}\u00a0min`].filter(Boolean).join(' · '),
        state: s.state,
        status: partStatus(s, next?.kind === 'checkpoint' && next.part === s.part),
        isNext: next?.kind === 'checkpoint' && next.part === s.part,
        action: action ? { href: partHref, label: action } : null,
        tasks: s.tasks.map(({ chapter, isTestPassed, isQuizPassed }) => ({ number: chapter.number, name: chapter.name, isTestPassed, isQuizPassed })),
        isStarted: s.isPartlyPassed,
      };
    };
    const sole = isInParts(u) ? null : partView(w.parts[0]);
    const checkpointStatus = unitCheckpointStatus(w);
    return {
      key: u.key,
      label: `Unit ${u.number} · ${u.stage.when}`,
      name: unitName(u),
      goal: u.stage.goal,
      rows: u.chapters.map((ch) => {
        const view = chapterViews[ch.index];
        const lp = byLine.get(ch.slug);
        const isNext = next?.kind === 'lesson' && next.slug === ch.slug;
        const learned = lessonDone(lp);
        const passed = checkpointDone(lp);
        return {
          number: ch.number,
          name: ch.name,
          // A learned chapter opens on the Full map, with its steps and its crown; the checkpoint row is the way to its unit's checkpoint.
          href: isNext ? next.href : learned ? chapterOnMap(id, op.lines[ch.index]) : view.go.href,
          meta: [startOf(ch.index), view.meta].filter(Boolean).join(' · '),
          state: learned ? 'done' : isNext ? 'current' : 'later',
          status: learned ? (passed ? 'Passed' : 'Learned') : lp?.learned_at ? 'Play it back' : isNext ? 'Up next' : 'Not started',
          crown: learned && view.crown.level ? { level: view.crown.level, label: view.crown.label } : null,
          steps: [
            ...view.steps.map(({ label, href, done, score }) => ({ label, href, done, score })),
            ...(lp?.learned_at ? [{ label: 'Recall', href: view.recallHref, done: false }] : []),
          ],
        };
      }),
      checkpoint: {
        state: w.checkpoint,
        href: checkpointHref(id, u),
        meta: [
          `${total === 1 ? 'The line' : total === 2 ? 'Both lines' : `All ${total} lines`} from memory, plus quiz positions${isInParts(u) ? `, in ${u.parts.length} parts` : ''}`,
          checkpointStatus.when,
        ]
          .filter(Boolean)
          .join(' · '),
        status: checkpointStatus.status,
        isNext: next?.kind === 'checkpoint' && next.part.unit === u,
        parts: sole ? [] : w.parts.map(partView),
        action: sole?.action ?? null,
        tasks: sole?.tasks ?? [],
        isStarted: sole?.isStarted ?? false,
      },
    };
  });

  const waiting = p.units.find((w) => w.checkpoint === 'tomorrow');
  const waitingName = (w: UnitProgress) => {
    const phrase = partPhrase(w.current!.part);
    return phrase[0].toUpperCase() + phrase.slice(1);
  };
  const backlog =
    round.isBacklog && next?.kind === 'lesson'
      ? { text: `${round.left + round.rest} moves are due. Recall first keeps them.`, href: '/recall/session', label: 'Recall now' }
      : null;
  let upNext: UpNext;
  if (next?.kind === 'lesson') {
    const ch = chs[nextIndex];
    const lp = byLine.get(ch.slug);
    const unit = unitWith(ch.slug).unit;
    upNext = {
      eyebrow: `Up next · Unit ${unit.number}, chapter ${ch.number}`,
      title: ch.name,
      text: lp?.learned_at
        ? `You have learned this line. Play it back from memory to finish the lesson: ${ch.yourMoves} of your moves.`
        : `${ch.yourMoves} of your moves. The coach explains each one, then you play the line back from memory.`,
      board: boardOf(ch.index),
      chips: [
        { label: 'Learn', done: !!lp?.learned_at },
        { label: 'Play it back', done: false },
      ],
      href: next.href,
      label: next.label,
      aside: waiting && waiting.unit !== unit ? `${waitingName(waiting)} is best tomorrow, after a night’s sleep.` : null,
      backlog,
    };
  } else if (next) {
    const { part } = next;
    const asks = checkpointAsks(part, byLine);
    upNext = {
      eyebrow: `Up next · Unit ${part.unit.number}`,
      title: next.name,
      text: next.isTomorrow
        ? part.number > 1
          ? `Part ${part.number} goes best after a night’s sleep, but it is ready now.`
          : 'Every lesson in this unit is done. The checkpoint goes best after a night’s sleep, but it is ready now.'
        : isInParts(part.unit)
          ? `${partChapters(part)}: each line from memory, and the positions where the opponent leaves the book. What passes stays passed.`
          : 'Each line in this unit from memory, and the positions where the opponent leaves the book. What passes stays passed.',
      board: boardOf(part.chapters[0].index),
      chips: [
        { label: `${asks.lines.length} ${asks.lines.length === 1 ? 'line' : 'lines'} from memory`, done: !asks.lines.length },
        { label: `${asks.quizzes.length} ${asks.quizzes.length === 1 ? 'quiz' : 'quizzes'}`, done: !asks.quizzes.length },
      ],
      href: next.href,
      label: next.label,
      aside: null,
      backlog: null,
    };
  } else {
    upNext = {
      eyebrow: 'Course complete',
      title: 'Every chapter learned, every checkpoint passed',
      text: afterCourse.sub,
      board: { fen: hero.fen, flipped: op.orientation === 'black', last: { from: hero.from, to: hero.to } },
      chips: [],
      href: afterCourse.href,
      label: afterCourse.label,
      aside: null,
      backlog: null,
    };
  }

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
      href: `/repertoire/${id}`,
      icon: <Book size={20} />,
      title: 'Explore the tree',
      text: 'Every move the course teaches, with how well you know each one.',
    },
  ];

  const keepGoing: KeepGoing[] = p.path.after.map((stage) => ({
    name: stage.tier,
    when: stage.when,
    goal: stage.goal,
    ready: stage.ready,
    links: [
      ...(punish ? [{ href: `/openings/${id}/punish`, label: 'Punish the blunder' }] : []),
      ...(traps.length ? [{ href: `/openings/${id}?tab=traps`, label: 'The traps' }] : []),
      ...(club ? [{ href: `/play/spar/${id}?side=${sides[0]}`, label: 'Spar a club opponent' }] : []),
      ...(games.length ? [{ href: `/openings/${id}?tab=games`, label: 'Model games' }] : []),
    ],
  }));

  const tabs: SectionTab[] = [
    { id: 'path', label: 'Path' },
    { id: 'idea', label: 'The idea' },
    ...(traps.length ? [{ id: 'traps', label: 'Traps', count: traps.length }] : []),
    ...(sidelines ? [{ id: 'leave', label: 'When they leave' }] : []),
    ...(games.length ? [{ id: 'games', label: 'Model games', count: games.length }] : []),
    { id: 'map', label: 'Full map' },
  ];

  const panels: Record<string, React.ReactNode> = {
    path: (
      <Path
        upNext={upNext}
        units={pathUnits}
        after={keepGoing}
        side={
          <>
            {due ? (
              <section className="pside">
                <h2 className="pside__title">Keep it remembered</h2>
                <p className="muted">
                  {due} {op.name} move{due === 1 ? ' is' : 's are'} due.
                </p>
                <Link href={recallHref} className="btn btn--secondary">
                  Recall this course
                </Link>
              </section>
            ) : null}
            <section className="pside">
              <h2 className="pside__title">Practise freely</h2>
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
          </>
        }
      />
    ),
    map: (
      <section className="course-section" aria-labelledby="course-map-title">
        <div className="course-section__head">
          <h2 id="course-map-title">The map</h2>
          <p className="muted">Where the chapters part. Pick any move to see it on the board, or a chapter to see where it goes.</p>
        </div>
        <CourseMap
          map={map}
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
        // The lessons stay on the server: the page only needs what the rows show. Most common first is
        // by the club games that reach the move, how often the learner will meet it, not its share
        // at that point: a rare reply to a rare move is no common sideline.
        items={[...sidelines.items]
          .sort((a, b) => b.games - a.games)
          .map((s) => {
            const { line, ...row } = s;
            return { ...row, lessonName: sidelineName(op, s), variation: line ? variationOf(op, line.plies[(line.start ?? 0) + 1]?.nm) : null };
          })}
        chapters={[...chs].sort((a, b) => a.number - b.number).map((ch) => ({ slug: ch.slug, name: ch.name, number: ch.number }))}
        learned={[...learned]}
        drilled={[...byLine.values()].filter((l) => l.drilled_at).map((l) => l.line_slug)}
        recall={Object.fromEntries(
          sidelines.items
            .filter((s) => learned.has(s.slug))
            .map((s) => [s.slug, { isInRecall: !pausedSlugs.has(s.slug), due: chapterDue([...dueToday, ...held], op, s.slug, (slug) => learned.has(slug)).length }]),
        )}
        isCourseOut={isPaused}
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
                <b>
                  {p.learned} of {chs.length}
                </b>
                <span>
                  chapters learned · {p.checkpoints.passed} of {p.checkpoints.total} checkpoint{p.checkpoints.total === 1 ? '' : 's'}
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
                  {due ? (
                    <Link href={recallHref} className="course-band__fading">
                      {due} move{due === 1 ? '' : 's'} due: recall {due === 1 ? 'it' : 'them'} now
                    </Link>
                  ) : null}
                </div>
              ) : null}
            </div>
            {learned.size || isPaused ? <RecallSwitch onCover openingId={id} isInRecall={!isPaused} due={due} /> : null}
            {!p.next ? (
              <span className="course-band__done">
                <Check size={18} /> Course complete
              </span>
            ) : null}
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
