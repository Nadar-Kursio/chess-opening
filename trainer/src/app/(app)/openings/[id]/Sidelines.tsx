'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import Board from '@/components/Board';
import RecallSwitch from '@/components/ui/RecallSwitch';
import { Check, Trap } from '@/components/ui/icons';
import { turnOf } from '@/lib/course';
import { evalText } from '@/lib/engineView';
import { clubPercent, clubShare } from '@/lib/today';
import { trapTitle } from '@/lib/traps';
import type { Colour, CourseTrap, Sideline, SidelineKind, Sidelines as SidelineData, Variation } from '@/lib/types';

/* Where club players leave the chapters, and what to do then. Optional, so it stays out of the
   course's progress: most replies only need "keep your setup", and the few that need more say so. */

/** The opening the sideline's move turns the game into, and what the app calls it (sidelineName), from the lesson the server keeps. */
type Row = Omit<Sideline, 'line'> & { variation: Variation | null; lessonName: string };
type TrapNames = Record<string, Pick<CourseTrap, 'name' | 'group'>>;
/** A learned sideline's place in daily Recall: its switch, and its due moves, in Recall or not. */
type InRecall = Record<string, { isInRecall: boolean; due: number }>;

const KIND_LABEL: Record<SidelineKind, string> = {
  answer: 'Needs an answer',
  dodge: 'Trap to dodge',
  set: 'Trap to set',
  keep: 'Keep your setup',
  chapter: 'Has its own chapter',
};

const isStudy = (s: Row) => s.kind === 'answer' || s.kind === 'dodge' || s.kind === 'set';
const pctLabel = (s: Row) => (s.pct ? `${s.pct}%` : 'Rare');
const gamesLabel = new Intl.NumberFormat('en-GB', { notation: 'compact', maximumSignificantDigits: 3 });
// Enough to see what the group is about on a phone; the rest comes a page at a time.
const SHOWN = 6;
const PAGE = 12;
// The filter for sidelines that leave before the chapters part (chapter null in the data).
const BEFORE = 'before-the-chapters';
// The filter for the sidelines the learner has learned, wherever they leave.
const LEARNED = 'learned';

export default function Sidelines({
  openingId,
  orientation,
  source,
  scanned,
  games,
  elo,
  depth,
  moments,
  coverage,
  items,
  chapters,
  learned,
  drilled,
  recall,
  isCourseOut,
  traps,
}: Pick<SidelineData, 'source' | 'scanned' | 'games' | 'elo' | 'depth' | 'moments' | 'coverage'> & {
  openingId: string;
  orientation: Colour;
  items: Row[];
  chapters: { slug: string; name: string; number: number }[];
  learned: string[];
  drilled: string[];
  recall: InRecall;
  isCourseOut: boolean;
  traps: TrapNames;
}) {
  // A link to one sideline (?line=, from a Recall card) opens its row, under All.
  const linkedSlug = useSearchParams().get('line');
  const linked = items.find((s) => s.slug === linkedSlug);
  const [chapter, setChapter] = useState<string | null>(null);
  const [moment, setMoment] = useState<number | null>(null);
  const [selected, setSelected] = useState(linked?.slug ?? items.find(isStudy)?.slug ?? items[0]?.slug);
  const [open, setOpen] = useState(!!linked);
  const [shownCount, setShownCount] = useState(() => {
    const counts = { study: SHOWN, keep: SHOWN };
    if (linked) counts[isStudy(linked) ? 'study' : 'keep'] = Math.max(SHOWN, items.filter((s) => isStudy(s) === isStudy(linked)).indexOf(linked) + 1);
    return counts;
  });

  // Once per link: a save or a refresh renders the page again, and must leave the learner where they are.
  const broughtTo = useRef<string | null>(null);
  const linkedRow = linked?.slug ?? null;
  useEffect(() => {
    if (!linkedRow || broughtTo.current === linkedRow) return;
    broughtTo.current = linkedRow;
    const row = document.getElementById(rowId(linkedRow));
    row?.scrollIntoView({ block: 'start' });
    row?.querySelector<HTMLElement>('.sideline__row')?.focus({ preventScroll: true });
  }, [linkedRow]);

  const group = chapter === BEFORE ? null : chapter;
  const inGroup = (s: Pick<Row, 'chapter' | 'slug'>) => !chapter || (chapter === LEARNED ? learned.includes(s.slug) : s.chapter === group);
  const shown = items.filter((s) => inGroup(s) && (moment === null || s.moment === moment));
  const study = shown.filter(isStudy);
  const keep = shown.filter((s) => !isStudy(s));
  const studyShown = study.slice(0, shownCount.study);
  const keepShown = keep.slice(0, shownCount.keep);
  const learnedCount = items.filter((s) => learned.includes(s.slug)).length;
  const before = items.filter((s) => s.chapter === null).length;
  const groupMoments = chapter
    ? moments
        .filter((m) => m.chapter === group && items.some((s) => s.chapter === group && s.moment === m.index))
        // A chapter's moves in the order they're played; the replies before the chapters, most played first.
        .sort((a, b) => (group === null ? b.leave - a.leave : a.index - b.index))
    : [];
  const filter = (next: string | null, at: number | null) => {
    setChapter(next);
    setMoment(at);
    setShownCount({ study: SHOWN, keep: SHOWN });
    // The detail panel follows the list: never a row the filter has just hidden.
    const nextGroup = next === BEFORE ? null : next;
    const rows = items.filter((s) => (!next || (next === LEARNED ? learned.includes(s.slug) : s.chapter === nextGroup)) && (at === null || s.moment === at));
    const first = rows.find(isStudy) ?? rows[0];
    if (first) setSelected(first.slug);
    setOpen(false);
  };
  const current = items.find((s) => s.slug === selected) ?? items[0];

  const { studied, available } = clubShare(coverage, learned);
  const studyDone = items.filter((s) => isStudy(s) && learned.includes(s.slug)).length;
  const studyTotal = items.filter(isStudy).length;

  const pick = (slug: string) => {
    setOpen(slug !== selected || !open);
    setSelected(slug);
  };

  const detail = (s: Row) => (
    <Detail
      s={s}
      openingId={openingId}
      orientation={orientation}
      chapters={chapters}
      learned={learned}
      drilled={drilled}
      recall={recall[s.slug]}
      isCourseOut={isCourseOut}
      traps={traps}
    />
  );

  const row = (s: Row) => (
    <article key={s.slug} id={rowId(s.slug)} className={`card sideline${s.slug === selected ? ' sideline--on' : ''}`}>
      <button type="button" className="sideline__row" onClick={() => pick(s.slug)} aria-pressed={s.slug === selected}>
        <span className="sideline__num">{s.num}</span>
        <span className="sideline__text">
          {s.name ? <b className="sideline__name">{s.lessonName}</b> : null}
          <span className="sideline__tags">
            <span className={`chip chip--${s.kind}`}>{KIND_LABEL[s.kind]}</span>
            <span className="muted small">after {s.after}</span>
            {s.trap && traps[s.trap] ? (
              <span className="sideline__trap" title={trapTitle(traps[s.trap].name)}>
                <Trap size={14} /> {trapTitle(traps[s.trap].name)}
              </span>
            ) : null}
          </span>
          <span>{s.short}</span>
        </span>
        {learned.includes(s.slug) ? (
          <span className="sideline__done">
            <Check size={16} /> {recall[s.slug]?.isInRecall === false ? 'Learned, out of Recall' : 'Learned'}
          </span>
        ) : null}
        <span className="sideline__pct">
          <b>{pctLabel(s)}</b>
          <small>{gamesLabel.format(s.games)} games</small>
          {/* The button already reads the share and the count; the tip is the long form, for a mouse. */}
          <span className="sideline__tip" aria-hidden="true">
            <b>{s.games.toLocaleString('en-GB')} games</b>
            {s.pct ? `${s.pct}%` : 'Under 1%'} of the {s.at.toLocaleString('en-GB')} club games after {s.after} went {s.num}. The more games, the more often you’ll meet it.
          </span>
        </span>
      </button>
      {s.slug === selected && open ? <div className="sideline__inline">{detail(s)}</div> : null}
    </article>
  );

  return (
    <section className="sidelines" id="sidelines" aria-label="When they leave the line">
      <div className="sidelines__head">
        <div className="sidelines__intro">
          <h2 className="section__title">When they leave the line</h2>
          <p>Club players leave a chapter early. Most of the time you just keep playing your setup. These are the moments when you can’t.</p>
        </div>
        <div className="card sidelines__meter">
          <div className="sidelines__meter-nums">
            <span>Club replies you’ve studied, first five moves</span>
            <span>
              {clubPercent(studied)}% of {clubPercent(available)}%
            </span>
          </div>
          <div className="sidelines__meter-bar" role="img" aria-label={`${clubPercent(studied)}% studied, ${clubPercent(available)}% taught by this course`}>
            <span style={{ width: `${studied}%` }} />
            <span style={{ width: `${Math.max(0, available - studied)}%` }} />
          </div>
          <span className="muted small">
            {studyDone} of {studyTotal} worth studying done
          </span>
        </div>
      </div>

      <div className="sidelines__filters" role="group" aria-label="Which sidelines">
        <button type="button" className="sidelines__filter" aria-pressed={!chapter} onClick={() => filter(null, null)}>
          <b>All</b>
          <small>Most common first</small>
        </button>
        {learnedCount ? (
          <button type="button" className="sidelines__filter" aria-pressed={chapter === LEARNED} onClick={() => filter(LEARNED, null)}>
            <b>Learned</b>
            <small>
              {learnedCount} {learnedCount === 1 ? 'sideline' : 'sidelines'}
            </small>
          </button>
        ) : null}
        {before ? (
          <button type="button" className="sidelines__filter" aria-pressed={chapter === BEFORE} onClick={() => filter(BEFORE, null)}>
            <b>Before the chapters</b>
            <small>{before} places</small>
          </button>
        ) : null}
        {chapters.map((ch) => {
          const count = items.filter((s) => s.chapter === ch.slug).length;
          return count ? (
            <button key={ch.slug} type="button" className="sidelines__filter" aria-pressed={chapter === ch.slug} onClick={() => filter(ch.slug, null)}>
              <b>Chapter {ch.number}</b>
              <small>{count} places</small>
            </button>
          ) : null;
        })}
      </div>

      {groupMoments.length > 1 ? (
        <div className="sidelines__filters" role="group" aria-label="Which move">
          {groupMoments.map((m) => (
            <button
              key={m.index}
              type="button"
              className="sidelines__filter"
              aria-pressed={moment === m.index}
              onClick={() => filter(chapter, moment === m.index ? null : m.index)}
            >
              <b>{m.label}</b>
              <small>{m.chapter === null ? `${m.leave}% play it` : `${m.leave}% leave here`}</small>
            </button>
          ))}
        </div>
      ) : null}

      <div className="sidelines__body">
        <div className="sidelines__list">
          {study.length ? (
            <div className="sidelines__group">
              <h3>Worth studying</h3>
              {studyShown.map(row)}
              {studyShown.length < study.length ? (
                <button type="button" className="btn btn--ghost" onClick={() => setShownCount({ ...shownCount, study: shownCount.study + PAGE })}>
                  Show {Math.min(PAGE, study.length - studyShown.length)} more of {study.length - studyShown.length}
                </button>
              ) : null}
            </div>
          ) : chapter === LEARNED ? null : (
            <p className="sidelines__source">Nothing to study here. Every common reply keeps your setup.</p>
          )}
          {keep.length ? (
            <div className="sidelines__group">
              <h3>Keep your setup</h3>
              {keepShown.map(row)}
              {keepShown.length < keep.length ? (
                <button type="button" className="btn btn--ghost" onClick={() => setShownCount({ ...shownCount, keep: shownCount.keep + PAGE })}>
                  Show {Math.min(PAGE, keep.length - keepShown.length)} more of {keep.length - keepShown.length}
                </button>
              ) : null}
            </div>
          ) : null}
          <p className="sidelines__source">
            {games.toLocaleString('en-GB')} games between {elo[0]} and {elo[1]} rated players, no bullet, from {scanned.toLocaleString('en-GB')} in {source}.
            Percentages are of games reaching that position, and the game counts say how often you’ll meet each move. Scores are Stockfish at depth {depth}, from White’s side.
          </p>
        </div>
        {current ? <aside className="card sidelines__aside">{detail(current)}</aside> : null}
      </div>
    </section>
  );
}

const rowId = (slug: string) => `sideline-${slug}`;

function Detail({
  s,
  openingId,
  orientation,
  chapters,
  learned,
  drilled,
  recall,
  isCourseOut,
  traps,
}: {
  s: Row;
  openingId: string;
  orientation: Colour;
  chapters: { slug: string; name: string; number: number }[];
  learned: string[];
  drilled: string[];
  recall: InRecall[string] | undefined;
  isCourseOut: boolean;
  traps: TrapNames;
}) {
  const trap = s.trap ? traps[s.trap] : undefined;
  const target = chapters.find((ch) => ch.slug === s.target);
  const hasLearned = learned.includes(s.slug);
  return (
    <div className="sideline-detail">
      <Board
        fen={s.fen}
        orientation={turnOf(orientation)}
        last={{ from: s.from, to: s.to }}
        arrows={s.play ? [{ from: s.play.from, to: s.play.to, kind: 'hint' }] : []}
        coordinates={false}
        animate={false}
      />
      <div className="sideline-detail__title">
        {s.num}
        <span className={`chip chip--${s.kind}`}>{KIND_LABEL[s.kind]}</span>
      </div>
      {s.name ? <span className="sideline-detail__name">{s.lessonName}</span> : null}
      {s.variation ? (
        <span className="sideline-detail__variation">
          {s.variation.name} <span className="eco">{s.variation.eco}</span>
        </span>
      ) : null}
      <p className="sideline-detail__note" dangerouslySetInnerHTML={{ __html: s.note }} />
      <span className="muted small">
        {s.games.toLocaleString('en-GB')} of {s.at.toLocaleString('en-GB')} club games at this point
      </span>
      {s.bestEv !== undefined ? (
        <div className="sideline-detail__scores">
          {s.auto && s.autoEv !== undefined ? (
            <>
              <span>Your usual move: {s.auto}</span>
              <span className={s.kind === 'answer' || s.kind === 'dodge' ? 'sideline-detail__bad' : undefined}>{evalText({ ev: s.autoEv })}</span>
            </>
          ) : null}
          <span>Engine’s best: {s.best}</span>
          <span>{evalText({ ev: s.bestEv })}</span>
        </div>
      ) : null}
      <div className="sideline-detail__actions">
        {target ? (
          <Link className="btn btn--primary" href={`/openings/${openingId}/${target.slug}/learn`}>
            Open chapter {target.number}
          </Link>
        ) : (
          <>
            <Link className={hasLearned ? 'btn btn--ghost' : 'btn btn--primary'} href={`/openings/${openingId}/${s.slug}/learn`}>
              Learn, {s.yourMoves} move{s.yourMoves === 1 ? '' : 's'}
            </Link>
            <Link className={hasLearned ? 'btn btn--primary' : 'btn btn--ghost'} href={`/openings/${openingId}/${s.slug}/drill`}>
              Drill{drilled.includes(s.slug) ? ' again' : ''}
            </Link>
          </>
        )}
      </div>
      {recall ? (
        <div className="sideline-detail__recall">
          <RecallSwitch
            key={s.slug}
            openingId={openingId}
            isInRecall={recall.isInRecall}
            due={recall.due}
            onLesson={{ slug: s.slug, name: s.lessonName, isCourseOut }}
          />
          {recall.due ? (
            <Link href={`/recall/session?course=${openingId}&chapter=${s.slug}`} className="tap-link small">
              Recall its {recall.due === 1 ? 'due move' : `${recall.due} due moves`} now
            </Link>
          ) : null}
        </div>
      ) : null}
      {trap ? (
        <Link className="sideline-detail__trap" href={`/openings/${s.trap}`}>
          <Trap size={16} />
          <span>
            {trap.group === 'set' ? 'The trap this sets: ' : 'The trap this dodges: '}
            <b>{trapTitle(trap.name)}</b>
          </span>
        </Link>
      ) : null}
    </div>
  );
}
