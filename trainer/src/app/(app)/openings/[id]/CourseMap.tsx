'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import Crown from '@/components/ui/Crown';
import CrownHelp, { type CrownAbout } from '@/components/ui/CrownHelp';
import MiniBoard from '@/components/ui/MiniBoard';
import WinBar from '@/components/ui/WinBar';
import { Check, ChevronLeft, ChevronRight, Trap } from '@/components/ui/icons';
import type { MapBranch, MapFork, MapLine, MapMove } from '@/lib/courseMap';
import type { CrownView } from '@/lib/crowns';
import type { LineRecord } from '@/lib/types';
import { SectionLink } from './Sections';

/* The course as a map of where its chapters part, and a board that shows any move on it. The board
   walks one chapter at a time: a move puts it on a chapter that plays that move (the one already
   shown, when it does), and the arrows step along that chapter. On a wide screen the board and the
   chapter sit beside the map; on a phone a move opens a board under its label and a chapter opens
   in place. The CSS decides which of the two is seen. */

export interface ChapterStep {
  label: string;
  href: string;
  done: boolean;
  next: boolean;
  score?: string;
}

export interface ChapterView {
  index: number;
  name: string;
  note: string;
  /** "Foundation · 10 moves", and the chair when it isn't the course's. */
  meta: string;
  steps: ChapterStep[];
  go: { label: string; href: string };
  crown: CrownView;
  crownAbout: CrownAbout;
  recallHref: string;
  progress: string[];
  traps: { id: string; label: string; group: 'set' | 'watch' }[];
  point: string | null;
  record: LineRecord | null;
}

// What is open in place on a phone: the chosen chapter, or the board under one label of moves.
const CHAPTER = 'chapter';

type Step = 'back' | 'forward' | 'start' | 'end';
const KEYS: Record<string, Step> = { ArrowLeft: 'back', ArrowRight: 'forward', Home: 'start', End: 'end' };

const pct = (n: number) => (n > 0 && n < 1 ? 'under 1' : String(Math.round(n)));

export default function CourseMap({
  map,
  lines,
  chapters,
  initial,
  hasLeave,
  explore,
}: {
  map: MapBranch;
  lines: MapLine[];
  chapters: ChapterView[];
  initial: number;
  /** The course has a When they leave section for "other moves" to point at. */
  hasLeave: boolean;
  /** The course's explorer, which opens at a position given as ?at= and its moves. */
  explore: string;
}) {
  const end = (i: number) => lines[i].plies.length - 1;
  const [selected, setSelected] = useState(initial);
  const [ply, setPly] = useState(() => end(initial));
  const [peek, setPeek] = useState<{ line: number; ply: number } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  // On a phone a chapter or a board opens under what was tapped: bring it into view as it opens.
  useEffect(() => {
    if (!open) return;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.querySelector('.cnode-wrap--open, .cmap__stop')?.scrollIntoView({ block: 'nearest', behavior: smooth ? 'smooth' : 'auto' });
  }, [open, selected]);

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

  const board = (onClose?: () => void, peeking = false) => {
    const at = peeking && peek ? peek : { line: selected, ply };
    return (
      <MapBoard
        line={lines[at.line]}
        ply={at.ply}
        peek={peeking && !!peek}
        canBack={ply > 0}
        canForward={ply < end(selected)}
        onStep={step}
        explore={explore}
        onClose={onClose}
      />
    );
  };

  // A mouse resting on a move, or focus on it, shows it on the wide screen's board without going there.
  const glance = (m: MapMove) => setPeek(walked(m) && m.ply === ply ? null : { line: lineOf(m), ply: m.ply });

  const moves = (b: MapBranch, key: string) => (
    <span className="cmap__moves" data-moves={key} onPointerLeave={() => setPeek(null)} onBlur={() => setPeek(null)}>
      {b.moves.map((m) => (
        <button
          key={m.ply}
          type="button"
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

  const stop = (key: string) =>
    open === key ? (
      <div className="cmap__stop" role="region" aria-label="Board">
        {board(() => close(key))}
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
          <span className={`cnode__num${ch.steps[0].done ? ' cnode__num--on' : ''}`}>{allDone ? <Check size={18} /> : i + 1}</span>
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
        <CrownHelp about={ch.crownAbout} label={`Chapter ${i + 1}: ${ch.crown.label}. How crowns work`}>
          <Crown level={ch.crown.level} size="sm" />
        </CrownHelp>
        {shown ? (
          <div className="cmap__inline">
            <Panel ch={ch} board={board()} />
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

  const fork = (f: MapFork | null) => (f ? <li className="cmap__fork">{forkWords(f)}</li> : null);

  const branch = (b: MapBranch, parent: MapBranch, key: string) => {
    const continues = parent.chapters.length ? parent.chapters[parent.chapters.length - 1] : null;
    return (
      <li key={key} className={`cmap__branch${walked(b.moves[0]) ? ' cmap--on' : ''}`}>
        <div className="cmap__label">
          {continues !== null ? <span className="cmap__note">Continues chapter {continues + 1}</span> : null}
          {b.club !== null ? <span className="cmap__share">{pct(b.club)}% of club games</span> : null}
          {moves(b, key)}
        </div>
        {stop(key)}
        {b.chapters.length || b.branches.length ? (
          // A branch that only ends in its chapters keeps them under its label; a fork indents.
          <ul className={b.branches.length ? 'cmap__list' : 'cmap__list cmap__list--leaf'}>
            {b.chapters.map(node)}
            {fork(b.fork)}
            {b.branches.map((c, j) => branch(c, b, `${key}-${j}`))}
            {elsewhere(b)}
          </ul>
        ) : null}
      </li>
    );
  };

  return (
    <div className="cmap-grid">
      <div className="cmap">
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
          {fork(map.fork)}
          {map.branches.map((b, k) => branch(b, map, `b${k}`))}
          {elsewhere(map)}
        </ul>
      </div>
      <aside className="cmap__aside" aria-label={`Chapter ${selected + 1}`}>
        <Panel ch={chapters[selected]} board={board(undefined, true)} />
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
  canBack,
  canForward,
  onStep,
  explore,
  onClose,
}: {
  line: MapLine;
  ply: number;
  /** Shown while the pointer or focus rests on a label, without moving there. */
  peek: boolean;
  canBack: boolean;
  canForward: boolean;
  onStep: (to: Step) => void;
  explore: string;
  onClose?: () => void;
}) {
  const stop = line.plies[ply];
  const sans = line.plies.slice(1, ply + 1).map((p) => p.san);
  const href = `${explore}?side=${line.side}${sans.length ? `&at=${encodeURIComponent(sans.join('.'))}` : ''}`;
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
        <button type="button" className="icon-btn" aria-label="Back one move" disabled={!canBack} onClick={() => onStep('back')}>
          <ChevronLeft />
        </button>
        <p className="mboard__caption" aria-live="polite">
          <b>{stop.num ? `${peek ? 'Preview: after' : 'After'} ${stop.num}` : 'The starting position'}</b>
          {stop.variation ? <span>{stop.variation}</span> : null}
        </p>
        <button type="button" className="icon-btn" aria-label="Forward one move" disabled={!canForward} onClick={() => onStep('forward')}>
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
      <Link href={href} className="mboard__explore">
        Explore the tree from here
      </Link>
    </div>
  );
}

function stagesLabel(steps: ChapterStep[]) {
  return steps.map((s) => `${s.label} ${s.done ? 'done' : s.next ? 'next' : 'to do'}`).join(', ');
}

function Panel({ ch, board }: { ch: ChapterView; board: React.ReactNode }) {
  const [more, setMore] = useState(false);
  return (
    <div className="cpanel">
      <div className="cpanel__head">
        <span className="cpanel__eyebrow">
          Chapter {ch.index + 1} · {ch.meta}
        </span>
        <h3 className="cpanel__title">{ch.name}</h3>
      </div>
      <div className="cpanel__board">{board}</div>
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
      <p className="cpanel__note" dangerouslySetInnerHTML={{ __html: ch.note }} />
      <div className="cmemory">
        <div className="cmemory__head">
          <CrownHelp about={ch.crownAbout} label={`${ch.crown.label}. How crowns work`}>
            <Crown level={ch.crown.level} size="md" />
          </CrownHelp>
          <div>
            <h4>Memory</h4>
            <span>{ch.crown.label}</span>
          </div>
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
        {ch.progress.length ? <p className="muted">{ch.progress.join(' · ')}</p> : null}
        <CrownHelp about={ch.crownAbout} className="link-btn cmemory__how">
          How crowns work
        </CrownHelp>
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
