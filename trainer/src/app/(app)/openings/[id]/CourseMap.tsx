'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import Crown from '@/components/ui/Crown';
import CrownHelp, { type CrownAbout } from '@/components/ui/CrownHelp';
import MiniBoard from '@/components/ui/MiniBoard';
import RecallSwitch from '@/components/ui/RecallSwitch';
import WinBar from '@/components/ui/WinBar';
import { Check, ChevronLeft, ChevronRight, Trap } from '@/components/ui/icons';
import { mapAt, mapAtParam, type MapBranch, type MapFork, type MapLine, type MapMove } from '@/lib/courseMap';
import type { CrownView } from '@/lib/crowns';
import type { Colour, LineRecord } from '@/lib/types';
import { SectionLink } from './Sections';

/* The course as a map of where its chapters part, and a board that shows any move on it. The board
   walks one chapter at a time: a move puts it on a chapter that plays that move (the one already
   shown, when it does), and the arrows step along that chapter. On a wide screen the board and the
   chapter sit beside the map; on a phone a move opens a board under its label and a chapter opens
   in place. The CSS decides which of the two is seen. The position lives in the URL (?at=chapter
   slug and ply), so coming back from the explorer lands on it again. */

export interface ChapterStep {
  label: string;
  href: string;
  done: boolean;
  next: boolean;
  score?: string;
}

export interface ChapterView {
  index: number;
  /** Its place on the path, the number the app calls it by. */
  number: number;
  name: string;
  note: string;
  /** "Foundation · 10 moves", and the chair when it isn't the course's. */
  meta: string;
  steps: ChapterStep[];
  go: { label: string; href: string };
  crown: CrownView;
  crownAbout: CrownAbout;
  recallHref: string;
  /** A learned chapter's switch in daily Recall; null before its Learn. */
  recall: { openingId: string; slug: string; isInRecall: boolean; isCourseOut: boolean } | null;
  progress: string[];
  traps: { id: string; label: string; group: 'set' | 'watch' }[];
  point: string | null;
  record: LineRecord | null;
}

// What is open in place on a phone: the chosen chapter, or the board under one label of moves.
const CHAPTER = 'chapter';

// How long a return from Recall keeps its place against the router's scroll, unless the learner moves first.
const LANDING_MS = 3000;
const USER_INPUT = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;

type Step = 'back' | 'forward' | 'start' | 'end';
const KEYS: Record<string, Step> = { ArrowLeft: 'back', ArrowRight: 'forward', Home: 'start', End: 'end' };

const pct = (n: number) => (n > 0 && n < 1 ? 'under 1' : String(Math.round(n)));
const smooth = () => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
const after = (num: string) => (num ? `After ${num}` : 'The starting position');

/** Arrow keys between the buttons of one row, which keeps a single tab stop; `press` also clicks. */
function rove(e: React.KeyboardEvent<HTMLElement>, press: boolean) {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const items = [...e.currentTarget.querySelectorAll<HTMLButtonElement>(':scope > button')];
  const at = items.indexOf(document.activeElement as HTMLButtonElement);
  const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: items.length - 1 }[e.key];
  if (at < 0 || to === undefined) return;
  e.preventDefault();
  if (to < 0 || to >= items.length || to === at) return;
  items.forEach((b, i) => (b.tabIndex = i === to ? 0 : -1));
  items[to].focus();
  if (press) items[to].click();
}

export default function CourseMap({
  map,
  lines,
  chapters,
  initial,
  hasLeave,
  explore,
  orientation,
}: {
  map: MapBranch;
  lines: MapLine[];
  chapters: ChapterView[];
  initial: number;
  /** The course has a When they leave section for "other moves" to point at. */
  hasLeave: boolean;
  /** The course's explorer, which opens at a position given as ?at= and its moves. */
  explore: string;
  /** The side the course is taught from, which the board is seen from unless a chapter says otherwise. */
  orientation: Colour;
}) {
  const end = (i: number) => lines[i].plies.length - 1;
  const params = useSearchParams();
  const asked = mapAt(params.get('at'), lines);
  const [selected, setSelected] = useState(asked?.line ?? initial);
  const [ply, setPly] = useState(asked?.ply ?? end(initial));
  const [peek, setPeek] = useState<{ line: number; ply: number } | null>(null);
  // Back from a chapter's Recall round (?open=1): the chapter it came from opens, at its Memory block.
  const landing = useRef(asked !== null && params.get('open') === '1');
  const [open, setOpen] = useState<string | null>(landing.current ? CHAPTER : null);
  const aside = useRef<HTMLElement>(null);
  const moved = useRef(false);
  // On a phone a chapter or a board opens under what was tapped: bring it into view as it opens.
  useEffect(() => {
    if (!open || landing.current) return;
    document.querySelector('.cnode-wrap--open, .cmap__stop')?.scrollIntoView({ block: 'nearest', behavior: smooth() });
  }, [open, selected]);

  // A new chapter beside the map starts from its title.
  useEffect(() => {
    aside.current?.scrollTo({ top: 0 });
  }, [selected]);

  useEffect(() => {
    if (!landing.current) return;
    landing.current = false;
    const url = new URL(window.location.href);
    url.searchParams.delete('open');
    window.history.replaceState(null, '', url);
    const column = aside.current;
    const place = () => {
      if (!column || getComputedStyle(column).display === 'none') {
        document.querySelector('.cnode-wrap--open .cmemory')?.scrollIntoView({ block: 'center' });
        return;
      }
      // Beside the map: the window brings the column to where it pins, then the column ends on the
      // Memory block, or starts it right under the board where the block is taller than the room there.
      const memory = column.querySelector('.cmemory');
      const pinned = column.querySelector('.cpanel__board');
      if (!memory || !pinned) return;
      window.scrollTo({ top: window.scrollY + column.getBoundingClientRect().top - parseFloat(getComputedStyle(column).top) });
      column.scrollTop += memory.getBoundingClientRect().bottom - column.getBoundingClientRect().bottom;
      column.scrollTop -= Math.max(0, pinned.getBoundingClientRect().bottom - memory.getBoundingClientRect().top);
    };
    place();
    // The round's save refreshes the page as it lands (OutboxSync), and the router then takes the
    // window back to the top: put the chapter back if that happens before the learner moves.
    const again = () => {
      if (window.scrollY === 0) place();
    };
    const settle = () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', again);
      for (const e of USER_INPUT) window.removeEventListener(e, settle);
    };
    const timer = setTimeout(settle, LANDING_MS);
    window.addEventListener('scroll', again);
    for (const e of USER_INPUT) window.addEventListener(e, settle, { passive: true });
    return settle;
  }, []);

  useEffect(() => {
    if (!moved.current) {
      moved.current = true;
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.set('at', mapAtParam(lines[selected], ply));
    window.history.replaceState(null, '', url);
  }, [lines, selected, ply]);

  const lineOf = (m: MapMove) => (m.lines.includes(selected) ? selected : m.lines[0]);
  const walked = (m: MapMove) => m.lines.includes(selected) && m.ply <= ply;

  const pick = (i: number) => {
    setOpen(i !== selected || open !== CHAPTER ? CHAPTER : null);
    setSelected(i);
    setPly(end(i));
    setPeek(null);
  };

  const visit = (m: MapMove, key: string) => {
    setSelected(lineOf(m));
    setPly(m.ply);
    setPeek(null);
    setOpen(key);
  };

  const step = (to: Step) => {
    const last = end(selected);
    setPly({ back: Math.max(0, ply - 1), forward: Math.min(last, ply + 1), start: 0, end: last }[to]);
    setPeek(null);
  };

  const close = (key: string) => {
    setOpen(null);
    // The board held focus: hand it back to the move it was opened from.
    const label = document.querySelector(`[data-moves='${key}']`);
    (label?.querySelector<HTMLElement>('[aria-current]') ?? label?.querySelector<HTMLElement>('button'))?.focus();
  };

  const jump = (b: MapBranch, key: string) => {
    const first = document.querySelector<HTMLElement>(`[data-moves='${key}'] button`);
    first?.scrollIntoView({ block: 'center', behavior: smooth() });
    // Focus first: it would otherwise preview the move it has just pinned.
    first?.focus({ preventScroll: true });
    visit(b.moves[0], key);
  };

  const onBoard = (peeking: boolean) => (peeking && peek ? peek : { line: selected, ply });

  const board = (onClose?: () => void, peeking = false) => {
    const at = onBoard(peeking);
    const side = lines[at.line].side;
    return (
      <MapBoard
        line={lines[at.line]}
        ply={at.ply}
        peek={peeking && !!peek}
        seen={side !== orientation ? `Seen from ${side === 'white' ? 'White' : 'Black'}` : null}
        canBack={ply > 0}
        canForward={ply < end(selected)}
        onStep={step}
        onClose={onClose}
      />
    );
  };

  // Apart from the board: beside the map the board stays pinned, and the link scrolls with the chapter.
  const exploreLink = (peeking = false) => {
    const at = onBoard(peeking);
    const line = lines[at.line];
    const sans = line.plies.slice(1, at.ply + 1).map((p) => p.san);
    return (
      <Link href={`${explore}?side=${line.side}${sans.length ? `&at=${encodeURIComponent(sans.join('.'))}` : ''}`} className="mboard__explore">
        Explore the tree from here
      </Link>
    );
  };

  // A mouse resting on a move, or focus on it, shows it on the wide screen's board without going there.
  const glance = (m: MapMove) => setPeek(walked(m) && m.ply === ply ? null : { line: lineOf(m), ply: m.ply });

  // One tab stop per row of moves: the move on the board when the row has it, else its first.
  const moves = (b: MapBranch, key: string) => {
    const stop = Math.max(0, b.moves.findIndex((m) => walked(m) && m.ply === ply));
    return (
      <span
        className="cmap__moves"
        role="toolbar"
        aria-label="Moves"
        data-moves={key}
        onKeyDown={(e) => rove(e, true)}
        onPointerLeave={() => setPeek(null)}
        onBlur={() => setPeek(null)}
      >
        {b.moves.map((m, i) => (
          <button
            key={m.ply}
            type="button"
            tabIndex={i === stop ? 0 : -1}
            className={`cmove${walked(m) ? ' cmove--walked' : ''}`}
            aria-current={walked(m) && m.ply === ply ? 'step' : undefined}
            onPointerEnter={(e) => e.pointerType === 'mouse' && glance(m)}
            onFocus={() => glance(m)}
            onClick={() => visit(m, key)}
          >
            {m.label}
          </button>
        ))}
      </span>
    );
  };

  const stop = (key: string) =>
    open === key ? (
      <div className="cmap__stop" role="region" aria-label="Board">
        {board(() => close(key))}
        {exploreLink()}
      </div>
    ) : null;

  const node = (i: number) => {
    const ch = chapters[i];
    const allDone = ch.steps.every((s) => s.done);
    const on = i === selected;
    const shown = on && open === CHAPTER;
    return (
      <li key={i} className={`cnode-wrap cnode-wrap--crown${shown ? ' cnode-wrap--open' : ''}${on && ply === end(i) ? ' cmap--on' : ''}`}>
        <button
          type="button"
          className={`cnode${allDone ? ' cnode--done' : ''}`}
          aria-expanded={shown}
          aria-current={on ? 'true' : undefined}
          onClick={() => pick(i)}
        >
          <span className={`cnode__num${ch.steps[0].done ? ' cnode__num--on' : ''}`}>{allDone ? <Check size={18} /> : ch.number}</span>
          <span className="cnode__text">
            <span className="cnode__name">{ch.name}</span>
            <span className="cnode__stages">
              <span className="cnode__pips" role="img" aria-label={stagesLabel(ch.steps)}>
                {ch.steps.map((s) => (
                  <span key={s.label} className={`pip${s.done ? ' pip--done' : s.next ? ' pip--next' : ''}`} />
                ))}
              </span>
              <span className="cnode__meta">{ch.meta}</span>
            </span>
          </span>
        </button>
        <CrownHelp about={ch.crownAbout} label={`Chapter ${ch.number}: ${ch.crown.label}. How crowns work`}>
          <Crown level={ch.crown.level} size="sm" />
        </CrownHelp>
        {shown ? (
          <div className="cmap__inline">
            <Panel ch={ch} board={board()} explore={exploreLink()} />
          </div>
        ) : null}
      </li>
    );
  };

  const elsewhere = (b: MapBranch) =>
    b.elsewhere !== null && b.elsewhere >= 1 ? (
      <li className="cmap__else">
        {hasLeave ? (
          <SectionLink tab="leave">Other moves: {pct(b.elsewhere)}% of club games here</SectionLink>
        ) : (
          <span>Other moves: {pct(b.elsewhere)}% of club games here</span>
        )}
      </li>
    ) : null;

  // The branches of a fork sit far apart on the map: the fork names each one, with the same club
  // share its label shows, as a way to jump there.
  const fork = (b: MapBranch, key: string) =>
    b.fork ? (
      <li className="cmap__fork">
        <span>{forkWords(b.fork)}:</span>
        <span className="cmap__alts" role="toolbar" aria-label="Go to a branch" onKeyDown={(e) => rove(e, false)}>
          {b.branches.map((c, j) => (
            <button
              key={j}
              type="button"
              tabIndex={j ? -1 : 0}
              className="cmap__alt"
              aria-label={`${c.moves[0].label}${c.club !== null ? `, ${pct(c.club)}% of club games` : ''}`}
              onClick={() => jump(c, `${key}-${j}`)}
            >
              {c.moves[0].label}
              {c.club !== null ? <span className="cmap__alt-share">{pct(c.club)}%</span> : null}
            </button>
          ))}
        </span>
      </li>
    ) : null;

  const branch = (b: MapBranch, parent: MapBranch, key: string) => {
    const continues = parent.chapters.length ? parent.chapters[parent.chapters.length - 1] : null;
    return (
      <li key={key} className={`cmap__branch${walked(b.moves[0]) ? ' cmap--on' : ''}`}>
        <div className="cmap__label">
          {continues !== null ? <span className="cmap__note">Continues chapter {chapters[continues].number}</span> : null}
          {b.club !== null ? <span className="cmap__share">{pct(b.club)}% of club games</span> : null}
          {moves(b, key)}
        </div>
        {stop(key)}
        {b.chapters.length || b.branches.length ? (
          // A branch that only ends in its chapters keeps them under its label; a fork indents.
          <ul className={b.branches.length ? 'cmap__list' : 'cmap__list cmap__list--leaf'}>
            {b.chapters.map(node)}
            {fork(b, key)}
            {b.branches.map((c, j) => branch(c, b, `${key}-${j}`))}
            {elsewhere(b)}
          </ul>
        ) : null}
      </li>
    );
  };

  const here = lines[selected].plies[ply];
  return (
    <div className="cmap-grid">
      <div className="cmap">
        <button type="button" className="cmap__skip" onClick={() => document.querySelector<HTMLElement>('.cmap__aside .mboard')?.focus()}>
          Skip to the board
        </button>
        {/* Said aloud when the board moves to a position, never for a preview. */}
        <p className="cmap__said" aria-live="polite">
          {after(here.num)}
        </p>
        {map.moves.length ? (
          <>
            <div className="cmap__trunk">
              {moves(map, 'trunk')}
              <span className="cmap__note">Every chapter starts here</span>
            </div>
            {stop('trunk')}
          </>
        ) : null}
        <ul className="cmap__list cmap__list--top">
          {map.chapters.map(node)}
          {fork(map, 'trunk')}
          {map.branches.map((b, k) => branch(b, map, `trunk-${k}`))}
          {elsewhere(map)}
        </ul>
      </div>
      <aside className="cmap__aside" aria-label={`Chapter ${chapters[selected].number}`} ref={aside}>
        <Panel ch={chapters[selected]} board={board(undefined, true)} explore={exploreLink(true)} />
      </aside>
    </div>
  );
}

function forkWords(f: MapFork) {
  if (f.chooser === 'you') return `Your choice at move ${f.move}`;
  return `${f.side === 'w' ? 'White' : 'Black'} chooses at move ${f.move}`;
}

/** The map's board: one chapter's position, stepped with the arrows or the arrow keys. */
function MapBoard({
  line,
  ply,
  peek,
  seen,
  canBack,
  canForward,
  onStep,
  onClose,
}: {
  line: MapLine;
  ply: number;
  /** Shown while the pointer or focus rests on a move, without moving there. */
  peek: boolean;
  /** "Seen from Black", where the board turns away from the course's own side. */
  seen: string | null;
  canBack: boolean;
  canForward: boolean;
  onStep: (to: Step) => void;
  onClose?: () => void;
}) {
  const stop = line.plies[ply];
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && onClose) return onClose();
    const to = KEYS[e.key];
    if (!to || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    onStep(to);
  };
  return (
    <div
      className={`mboard${peek ? ' mboard--peek' : ''}`}
      role="group"
      aria-label="Board. The arrow keys step through the moves."
      aria-keyshortcuts={`ArrowLeft ArrowRight Home End${onClose ? ' Escape' : ''}`}
      tabIndex={0}
      onKeyDown={keys}
    >
      <div className="mboard__board">
        <MiniBoard fen={stop.fen} flipped={line.side === 'black'} last={stop} />
      </div>
      <div className="mboard__bar">
        {/* aria-disabled rather than disabled: a disabled button would drop the focus at either end. */}
        <button type="button" className="icon-btn" aria-label="Back one move" aria-disabled={!canBack} onClick={() => canBack && onStep('back')}>
          <ChevronLeft />
        </button>
        <p className="mboard__caption">
          <b>{peek ? `Preview: ${stop.num ? `after ${stop.num}` : 'the starting position'}` : after(stop.num)}</b>
          {stop.variation ? <span>{stop.variation}</span> : null}
          {seen ? <span className="mboard__seen">{seen}</span> : null}
        </p>
        <button
          type="button"
          className="icon-btn"
          aria-label="Forward one move"
          aria-disabled={!canForward}
          onClick={() => canForward && onStep('forward')}
        >
          <ChevronRight />
        </button>
        {onClose ? (
          <button type="button" className="icon-btn" aria-label="Close the board" onClick={onClose}>
            <svg viewBox="0 0 24 24" width={20} height={20} aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
            </svg>
          </button>
        ) : null}
      </div>
    </div>
  );
}

function stagesLabel(steps: ChapterStep[]) {
  return steps.map((s) => `${s.label} ${s.done ? 'done' : s.next ? 'next' : 'to do'}`).join(', ');
}

function Panel({ ch, board, explore }: { ch: ChapterView; board: React.ReactNode; explore: React.ReactNode }) {
  const [more, setMore] = useState(false);
  return (
    <div className="cpanel">
      <div className="cpanel__head">
        <span className="cpanel__eyebrow">
          Chapter {ch.number} · {ch.meta}
        </span>
        <h3 className="cpanel__title">{ch.name}</h3>
      </div>
      <div className="cpanel__board">{board}</div>
      {explore}
      <Link href={ch.go.href} className="btn btn--primary btn--block">
        {ch.go.label}
      </Link>
      <ol className="cpanel__steps" aria-label="Steps">
        {ch.steps.map((s) => (
          <li key={s.label}>
            <Link
              href={s.href}
              className={`cstep${s.done ? ' cstep--done' : s.next ? ' cstep--next' : ''}`}
              aria-label={`${s.label}${s.score ? ` ${s.score}` : ''}${s.done ? ', done' : ''}`}
            >
              <span className="cstep__dot" aria-hidden="true">
                {s.done ? <Check size={14} /> : null}
              </span>
              {s.label}
              {s.score ? <span className="cstep__score">{s.score}</span> : null}
            </Link>
          </li>
        ))}
      </ol>
      {ch.progress.length ? <p className="cpanel__runs">{ch.progress.join(' · ')}</p> : null}
      <p className="cpanel__note" dangerouslySetInnerHTML={{ __html: ch.note }} />
      <div className="cmemory">
        <div className="cmemory__head">
          <Crown level={ch.crown.level} size="md" />
          <div>
            <h4>Memory</h4>
            <span>{ch.crown.label}</span>
          </div>
          <CrownHelp about={ch.crownAbout} className="link-btn cmemory__how">
            How crowns work
          </CrownHelp>
        </div>
        <p className="cmemory__lead">
          {ch.steps.every((s) => s.done) ? 'Chapter complete.' : 'The steps finish the chapter.'} The crown grows as you find its
          moves again on later days.
        </p>
        <p className="cmemory__goal">{ch.crown.goal}</p>
        {ch.crown.due ? (
          <p className="cmemory__due">
            {ch.crown.when} <Link href={ch.recallHref}>Recall {ch.crown.due === 1 ? 'it' : 'them'} now</Link>
          </p>
        ) : ch.crown.when ? (
          <p>{ch.crown.when}</p>
        ) : null}
        {ch.crown.progress ? <p className="muted">{ch.crown.progress}</p> : null}
        {ch.recall ? (
          <RecallSwitch
            key={ch.recall.slug}
            openingId={ch.recall.openingId}
            isInRecall={ch.recall.isInRecall}
            due={ch.crown.due}
            onLesson={{ slug: ch.recall.slug, name: `Chapter ${ch.number}: ${ch.name}`, isCourseOut: ch.recall.isCourseOut }}
          />
        ) : null}
      </div>
      {ch.traps.length ? (
        <div className="cpanel__chips">
          {ch.traps.map((t) => (
            <SectionLink key={t.id} tab="traps" hash={`trap-${t.id}`} className={`chip trap-chip trap-chip--${t.group}`}>
              <Trap size={14} /> {t.label}
            </SectionLink>
          ))}
        </div>
      ) : null}
      {ch.point ? (
        <div className="cpanel__point">
          <h4>Where this leaves you</h4>
          <p className={more ? undefined : 'clamp-3'} dangerouslySetInnerHTML={{ __html: ch.point }} />
          <button type="button" className="link-btn" aria-expanded={more} onClick={() => setMore(!more)}>
            {more ? 'Show less' : 'Read the plan'}
          </button>
        </div>
      ) : null}
      {ch.record ? <WinBar record={ch.record} /> : null}
    </div>
  );
}
