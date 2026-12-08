'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import Crown from '@/components/ui/Crown';
import CrownHelp, { type CrownAbout } from '@/components/ui/CrownHelp';
import MiniBoard from '@/components/ui/MiniBoard';
import WinBar from '@/components/ui/WinBar';
import { Check, Trap } from '@/components/ui/icons';
import type { MapBranch } from '@/lib/courseMap';
import type { CrownView } from '@/lib/crowns';
import type { LineRecord } from '@/lib/types';
import { SectionLink } from './Sections';

/* The course as a map of where its chapters part. Picking a chapter shows it beside the map on a
   wide screen and opens it in place on a phone; the CSS decides which of the two is seen. */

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
  board: { fen: string; from: string | null; to: string | null; flipped: boolean };
  point: string | null;
  record: LineRecord | null;
}

const SHORT = 4;
const short = (moves: string[]) => (moves.length > SHORT ? [...moves.slice(0, SHORT - 1), '…'] : moves).join(' ');
const pct = (n: number) => (n > 0 && n < 1 ? 'under 1' : String(Math.round(n)));

export default function CourseMap({
  map,
  chapters,
  initial,
  hasLeave,
}: {
  map: MapBranch;
  chapters: ChapterView[];
  initial: number;
  /** The course has a When they leave section for "other moves" to point at. */
  hasLeave: boolean;
}) {
  const [selected, setSelected] = useState(initial);
  const [open, setOpen] = useState(false);
  // On a phone the chapter opens under its button: bring it into view as it opens.
  useEffect(() => {
    if (!open) return;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.querySelector('.cnode-wrap--open')?.scrollIntoView({ block: 'nearest', behavior: smooth ? 'smooth' : 'auto' });
  }, [open, selected]);

  const pick = (i: number) => {
    setOpen(i !== selected || !open);
    setSelected(i);
  };

  const node = (i: number) => {
    const ch = chapters[i];
    const allDone = ch.steps.every((s) => s.done);
    const on = i === selected;
    return (
      <li key={i} className={`cnode-wrap cnode-wrap--crown${on && open ? ' cnode-wrap--open' : ''}`}>
        <button
          type="button"
          className={`cnode${allDone ? ' cnode--done' : ''}`}
          aria-expanded={on && open}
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
        {on && open ? (
          <div className="cmap__inline">
            <Panel ch={ch} />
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

  const branch = (b: MapBranch, parent: MapBranch, k: number) => {
    const continues = parent.chapters.length ? parent.chapters[parent.chapters.length - 1] : null;
    return (
      <li key={k} className="cmap__branch">
        <div className="cmap__label">
          {continues !== null ? <span className="cmap__note">Continues chapter {continues + 1}</span> : null}
          <span className="cmap__moves" title={b.moves.join(' ')}>
            {short(b.moves)}
          </span>
          {b.club !== null ? (
            <span className="cmap__share">{pct(b.club)}% of club games</span>
          ) : b.chooser === 'you' && parent.branches.length > 1 ? (
            <span className="cmap__note">Your choice</span>
          ) : null}
        </div>
        {b.chapters.length || b.branches.length ? (
          // A branch that only ends in its chapters keeps them under its label; a fork indents.
          <ul className={b.branches.length ? 'cmap__list' : 'cmap__list cmap__list--leaf'}>
            {b.chapters.map(node)}
            {b.branches.map((c, j) => branch(c, b, j))}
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
          <div className="cmap__trunk">
            <span className="cmap__trunk-moves">{map.moves.join(' ')}</span>
            <span className="cmap__note">Every chapter starts here</span>
          </div>
        ) : null}
        <ul className="cmap__list cmap__list--top">
          {map.chapters.map(node)}
          {map.branches.map((b, k) => branch(b, map, k))}
          {elsewhere(map)}
        </ul>
      </div>
      <aside className="cmap__aside" aria-label={`Chapter ${selected + 1}`}>
        <Panel ch={chapters[selected]} />
      </aside>
    </div>
  );
}

function stagesLabel(steps: ChapterStep[]) {
  return steps.map((s) => `${s.label} ${s.done ? 'done' : s.next ? 'next' : 'to do'}`).join(', ');
}

function Panel({ ch }: { ch: ChapterView }) {
  const [more, setMore] = useState(false);
  return (
    <div className="cpanel">
      <div className="cpanel__head">
        <span className="cpanel__eyebrow">
          Chapter {ch.index + 1} · {ch.meta}
        </span>
        <h3 className="cpanel__title">{ch.name}</h3>
      </div>
      <div className="cpanel__board">
        <MiniBoard fen={ch.board.fen} flipped={ch.board.flipped} last={ch.board} />
      </div>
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
        <p>{ch.crown.progress}</p>
        {ch.crown.next ? <p>{ch.crown.next}</p> : null}
        {ch.crown.due ? (
          <p className="cmemory__due">
            {ch.crown.due} <Link href={ch.recallHref}>Recall now</Link>
          </p>
        ) : null}
        {ch.progress.length ? <p className="muted">{ch.progress.join(' · ')}</p> : null}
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
