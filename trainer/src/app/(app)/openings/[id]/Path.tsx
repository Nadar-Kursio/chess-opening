import Link from 'next/link';
import type { ReactNode } from 'react';
import Crown from '@/components/ui/Crown';
import MiniBoard from '@/components/ui/MiniBoard';
import { Check, Flag, Play } from '@/components/ui/icons';
import type { CrownLevel } from '@/lib/crowns';
import type { CheckpointState, PartState } from '@/lib/units';
import '@/app/path.css';

/* The course page's Path: what comes next, with the one gold button, then the units in the order
   the path takes them, each chapter a lesson and each unit ending in a checkpoint. Every row stays
   a link, so the path only decides what the gold button suggests. */

export interface PathStep {
  label: string;
  href: string;
  done: boolean;
  score?: string;
}

export interface PathRow {
  number: number;
  name: string;
  href: string;
  /** "After 3...exf4, 34% · Foundation · 12 moves". */
  meta: string;
  state: 'done' | 'current' | 'later';
  status: string;
  crown: { level: CrownLevel; label: string } | null;
  steps: PathStep[];
}

/** A part of a unit's checkpoint, when it comes in parts. */
export interface PathPart {
  number: number;
  /** Null once passed: there is nothing left to ask. */
  href: string | null;
  /** "Chapters 1 and 2 · about 5 min". */
  meta: string;
  state: PartState;
  status: string;
  isNext: boolean;
  /** Its way in from the path: the next thing's, taking it before tomorrow, or a test-out. */
  action: { href: string; label: string } | null;
  /** Each chapter's Test and Quiz, passed or not. */
  tasks: PathChapterTasks[];
  /** Some of it has passed, but not all. */
  isStarted: boolean;
}

/** One chapter's row in a checkpoint: its two tasks, passed or not. */
export interface PathChapterTasks {
  number: number;
  name: string;
  isTestPassed: boolean;
  isQuizPassed: boolean;
}

export interface PathUnit {
  key: string;
  label: string;
  name: string;
  goal: string;
  rows: PathRow[];
  checkpoint: {
    state: CheckpointState;
    href: string;
    meta: string;
    status: string;
    isNext: boolean;
    /** Empty when the checkpoint is one sitting. */
    parts: PathPart[];
    /** A checkpoint in one sitting: its row's own button, tasks and start, as a part's would be. */
    action: PathPart['action'];
    tasks: PathChapterTasks[];
    isStarted: boolean;
  };
}

export interface UpNext {
  eyebrow: string;
  title: string;
  text: string;
  board: { fen: string; flipped: boolean; last: { from: string | null; to: string | null } | null } | null;
  chips: { label: string; done: boolean }[];
  href: string;
  label: string;
  /** A checkpoint waiting for tomorrow, said beside the lesson the path moved on to. */
  aside: string | null;
  /** So much is due that Recall comes first today: said quietly, with the way to it. */
  backlog: { text: string; href: string; label: string } | null;
}

export interface KeepGoing {
  name: string;
  when: string;
  goal: string;
  ready: string;
  links: { href: string; label: string }[];
}

export default function Path({ upNext, units, after, side }: { upNext: UpNext; units: PathUnit[]; after: KeepGoing[]; side: ReactNode }) {
  return (
    <div className="path">
      <div className="path__main">
        <section className="upnext" aria-labelledby="upnext-title">
          {upNext.board ? (
            <div className="upnext__board">
              <MiniBoard fen={upNext.board.fen} flipped={upNext.board.flipped} last={upNext.board.last} />
            </div>
          ) : null}
          <div className="upnext__head">
            <span className="upnext__eyebrow">{upNext.eyebrow}</span>
            <h2 id="upnext-title" className="upnext__title">
              {upNext.title}
            </h2>
          </div>
          <div className="upnext__body">
            <p className="upnext__text">{upNext.text}</p>
            {upNext.chips.length ? (
              <ol className="upnext__chips" aria-label="Steps">
                {upNext.chips.map((c, i) => (
                  <li
                    key={c.label}
                    className={`upnext__chip${c.done ? ' upnext__chip--done' : upNext.chips.findIndex((o) => !o.done) === i ? ' upnext__chip--now' : ''}`}
                  >
                    {c.done ? <Check size={14} /> : null}
                    {c.label}
                    {c.done ? <span className="sr-only">, done</span> : null}
                  </li>
                ))}
              </ol>
            ) : null}
            <Link href={upNext.href} className="btn btn--gold upnext__go">
              <Play size={18} /> {upNext.label}
            </Link>
            {upNext.aside ? <p className="upnext__aside">{upNext.aside}</p> : null}
            {upNext.backlog ? (
              <p className="upnext__aside">
                {upNext.backlog.text} <Link href={upNext.backlog.href}>{upNext.backlog.label}</Link>
              </p>
            ) : null}
          </div>
        </section>

        {units.map((u) => (
          <section key={u.key} className="punit" aria-labelledby={`unit-${u.key}`}>
            <header className="punit__head">
              <span className="punit__label">{u.label}</span>
              <h3 id={`unit-${u.key}`} className="punit__name">
                {u.name}
              </h3>
              <p className="punit__goal">{u.goal}</p>
            </header>
            <ol className="punit__rows">
              {u.rows.map((r) => (
                <li key={r.number} className={`prow prow--${r.state}`}>
                  <span className="prow__track" aria-hidden="true">
                    <span className="prow__node">{r.state === 'done' ? <Check size={18} /> : r.number}</span>
                    <span className="prow__rail" />
                  </span>
                  <div className="prow__card">
                    <div className="prow__top">
                      <Link href={r.href} className="prow__name">
                        <span className="sr-only">Chapter {r.number}: </span>
                        {r.name}
                      </Link>
                      <span className="prow__status">
                        {r.crown ? <Crown level={r.crown.level} size="sm" /> : null}
                        {r.crown ? r.crown.label : r.status}
                      </span>
                    </div>
                    <span className="prow__meta">{r.meta}</span>
                    <ul className="prow__steps" aria-label={`Chapter ${r.number} steps`}>
                      {r.steps.map((s) => (
                        <li key={s.label}>
                          <Link href={s.href} className={`prow__step${s.done ? ' prow__step--done' : ''}`}>
                            {s.done ? <Check size={12} /> : null}
                            {s.label}
                            {s.score ? ` ${s.score}` : null}
                            {s.done ? <span className="sr-only">, done</span> : null}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </li>
              ))}
              <li className={`prow prow--check prow--check-${u.checkpoint.state}${u.checkpoint.isNext ? ' prow--current' : ''}`}>
                <span className="prow__track" aria-hidden="true">
                  <span className="prow__node prow__node--check">
                    {u.checkpoint.state === 'passed' ? (
                      <Check size={18} />
                    ) : (
                      <Flag size={18} />
                    )}
                  </span>
                  <span className="prow__rail" />
                </span>
                <div className="prow__card">
                  <div className="prow__top">
                    <Link href={u.checkpoint.href} className="prow__name">
                      {u.name} checkpoint
                    </Link>
                    <span className="prow__status">{u.checkpoint.status}</span>
                  </div>
                  <span className="prow__meta">{u.checkpoint.meta}</span>
                  {u.checkpoint.parts.length ? (
                    <ol className="pparts" aria-label={`${u.name} checkpoint parts`}>
                      {u.checkpoint.parts.map((part) => (
                        <li key={part.number} className={`ppart ppart--${part.state}${part.isNext ? ' ppart--current' : ''}`}>
                          <span className="ppart__node" aria-hidden="true">
                            {part.state === 'passed' ? <Check size={14} /> : part.number}
                          </span>
                          <div className="ppart__body">
                            <div className="prow__top">
                              {part.href ? (
                                <Link href={part.href} className="ppart__name">
                                  Part {part.number}
                                </Link>
                              ) : (
                                <span className="ppart__name">Part {part.number}</span>
                              )}
                              <span className="prow__status">{part.status}</span>
                            </div>
                            <span className="prow__meta">{part.meta}</span>
                            {part.state === 'passed' ? null : <Tasks tasks={part.tasks} label={`Part ${part.number} chapters`} />}
                            <Action action={part.action} isStarted={part.isStarted} />
                          </div>
                        </li>
                      ))}
                    </ol>
                  ) : u.checkpoint.state === 'passed' ? null : (
                    <>
                      <Tasks tasks={u.checkpoint.tasks} label={`${u.name} checkpoint chapters`} />
                      <Action action={u.checkpoint.action} isStarted={u.checkpoint.isStarted} />
                    </>
                  )}
                </div>
              </li>
            </ol>
          </section>
        ))}

        {after.map((k) => (
          <section key={k.name} className="pkeep" aria-labelledby={`keep-${k.name}`}>
            <span className="punit__label">Keep going · {k.when}</span>
            <h3 id={`keep-${k.name}`} className="punit__name">
              {k.name}
            </h3>
            <p className="punit__goal">{k.goal}</p>
            <p className="pkeep__ready">{k.ready}</p>
            {k.links.length ? (
              <ul className="pkeep__links">
                {k.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="btn btn--secondary btn--sm">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </div>
      <aside className="path__side">{side}</aside>
    </div>
  );
}

/** One line a chapter: its number and name, and its two tasks, each ticked once passed. */
function Tasks({ tasks, label }: { tasks: PathChapterTasks[]; label: string }) {
  return (
    <ul className="ptasks" aria-label={label}>
      {tasks.map((t) => (
        <li key={t.number} className="ptasks__row">
          <span className="ptasks__n">
            <span className="sr-only">Chapter </span>
            {t.number}
          </span>
          <span className="ptasks__name" title={t.name}>
            {t.name}
          </span>
          <span className="ptasks__marks">
            <Mark label="Test" isPassed={t.isTestPassed} />
            <Mark label="Quiz" isPassed={t.isQuizPassed} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function Mark({ label, isPassed }: { label: string; isPassed: boolean }) {
  return (
    <span className={`ptasks__mark${isPassed ? ' ptasks__mark--passed' : ''}`}>
      {isPassed ? <Check size={12} /> : <span className="ptasks__open" aria-hidden="true" />}
      {label}
      <span className="sr-only">{isPassed ? ', passed' : ', not yet'}</span>
    </span>
  );
}

/** A part's button, and under it, once the part has started, that nothing passed is asked again. */
function Action({ action, isStarted }: { action: PathPart['action']; isStarted: boolean }) {
  if (!action) return null;
  return (
    <>
      <Link href={action.href} className="btn btn--secondary btn--sm prow__extra">
        {action.label}
      </Link>
      {isStarted ? <p className="prow__kept">What you passed stays passed.</p> : null}
    </>
  );
}
