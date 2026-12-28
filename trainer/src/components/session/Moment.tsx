'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { crownedChapter, momentSnapshot } from '@/app/fun-actions';
import Burst from '@/components/fun/Burst';
import { NewsDock } from '@/components/fun/FunNews';
import HopCheer from '@/components/mascot/HopCheer';
import Crown from '@/components/ui/Crown';
import { Board, Bolt, Check, Flame } from '@/components/ui/icons';
import { crownName } from '@/lib/crowns';
import type { HopFact } from '@/lib/mascots';
import { levelTravel, milestoneOf, type CrownedChapter, type Milestone, type Snapshot } from '@/lib/moments';
import { QUEUED_NOTE } from '@/lib/outbox';
import { usePrimaryKey } from './Frame';
import '@/app/crowns.css';
import '@/app/moments.css';

/* The end of a session: what was done, the XP it earned counting up as the level bar fills, and one
   way on. A felt-green screen of its own on a phone, the side panel on a wider screen. Confetti is
   kept for milestones (a chapter or course finished, a new crown level, a streak milestone, a personal
   best); an ordinary session ends calmly. The level-up card and the rows of news (a badge, a quest)
   are FunNews's own. */

export type MomentState =
  | { status: 'waiting' }
  | { status: 'none' }
  | {
      status: 'ready';
      gained: number;
      from: number;
      to: number;
      level: Snapshot['level'];
      milestone: Milestone | null;
      /** The names of the chapter a crown milestone is for. */
      crowned: CrownedChapter | null;
    };

/**
 * Reads the learner's standing when the session opens and again once its save lands; `settle` takes
 * the second read. `learn` marks a Learn session, which earns no crown milestone.
 */
export function useMoment(openingId: string | null, learn = false) {
  const before = useRef<Promise<Snapshot | null> | null>(null);
  // Which session the reads belong to: a late answer from one run mustn't land on the next one's end screen.
  const session = useRef(0);
  const [state, setState] = useState<MomentState>({ status: 'waiting' });
  const begin = useCallback(() => {
    session.current++;
    before.current = momentSnapshot(openingId).catch(() => null);
    setState((s) => (s.status === 'waiting' ? s : { status: 'waiting' }));
  }, [openingId]);
  useEffect(begin, [begin]);
  const settle = useCallback(() => {
    const settling = session.current;
    void Promise.all([before.current, momentSnapshot(openingId).catch(() => null)]).then(async ([was, now]) => {
      const milestone = was && now ? milestoneOf(was, now, { learn }) : null;
      const crowned = milestone?.kind === 'crown' ? await crownedChapter(milestone.chapter).catch(() => null) : null;
      if (session.current !== settling) return;
      setState(was && now ? { status: 'ready', ...levelTravel(was, now), level: now.level, milestone, crowned } : { status: 'none' });
    });
  }, [openingId, learn]);
  const skip = useCallback(() => setState({ status: 'none' }), []);
  return { state, begin, settle, skip };
}

/** Where a session's end screen goes on to, and a second way on beside it. */
export interface Onward {
  href: string;
  label: string;
  /** A route that redirects (/today/next): a full page load. */
  reload?: boolean;
  also?: { href: string; label: string };
}

export interface EndAction {
  label: string;
  href?: string;
  /** A full page load, for a page that must be read fresh from the server. */
  reload?: boolean;
  onClick?: () => void;
}

export interface Ending {
  /** What was done: the line, the course or the mode. */
  eyebrow: string;
  title: string;
  note?: string | null;
  status: 'saving' | 'saved' | 'queued' | 'rejected';
  stats: { value: string; label: string }[];
  cheer: 'good' | 'mixed';
  moment: MomentState;
  /** A milestone the session knows itself, such as a personal best. */
  milestone?: Milestone | null;
  /** Milestones this end screen says better itself, such as a chapter finished by a checkpoint. */
  ignore?: Milestone['kind'][];
  /** The run fell short: no tick, and the title leads. */
  isMiss?: boolean;
  primary: EndAction;
  secondary?: EndAction;
  /** What comes back in Recall, or what's worth another look. */
  detail?: ReactNode;
  /** What the session knows that Hop may remark on, beside the milestone and the best run. */
  facts?: HopFact[];
}

const COUNT_MS = 1100;

function milestoneWords(m: Milestone) {
  switch (m.kind) {
    case 'course':
      return 'Course finished';
    case 'chapter':
      return 'Chapter finished';
    case 'crown':
      return `${crownName(m.level)} crown`;
    case 'streak':
      return `${m.days} days in a row`;
    case 'level':
      return `Level ${m.level}: ${m.name}`;
    case 'best':
      return 'New personal best';
  }
}

/** What a milestone gives Hop to say: the crown's chapter, a streak, a Rush best. */
function milestoneFacts(m: Milestone | null, crowned: CrownedChapter | null): HopFact[] {
  if (m?.kind === 'crown' && crowned) return [{ kind: 'crown', level: m.level, chapter: crowned.number, course: crowned.course }];
  if (m?.kind === 'streak') return [{ kind: 'streak', days: m.days }];
  if (m?.kind === 'best') return [{ kind: 'best', score: m.score }];
  return [];
}

function MilestoneIcon({ m }: { m: Milestone | null }) {
  if (m?.kind === 'streak') return <Flame size={44} />;
  if (m?.kind === 'best') return <Bolt size={44} />;
  if (m?.kind === 'level') return <b className="moment__badge-n">{m.level}</b>;
  return <Check size={44} />;
}

/** A new crown, in its own metal, with the chapter and course it crowned. */
function CrownMilestone({ m, crowned }: { m: Extract<Milestone, { kind: 'crown' }>; crowned: CrownedChapter | null }) {
  return (
    <div className="moment__crown">
      <Crown level={m.level} />
      <span className="moment__crown-text">
        <b>{milestoneWords(m)}</b>
        {crowned ? (
          <>
            <span>
              Chapter {crowned.number}: {crowned.chapter}
            </span>
            <span>{crowned.course}</span>
            {m.more ? <span>And {m.more === 1 ? 'one more chapter' : `${m.more} more chapters`}</span> : null}
          </>
        ) : null}
      </span>
    </div>
  );
}

/** 0 to 1 over the count, eased out; at once when the learner asks for less motion. */
function useCountUp(run: boolean) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!run) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setT(1);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / COUNT_MS);
      setT(1 - (1 - k) ** 3);
      if (k < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [run]);
  return t;
}

export function Moment({
  end,
  bestRun,
  closeHref,
  onLook,
}: {
  end: Ending;
  /** The session's longest run of first tries, when it counts them. */
  bestRun?: number;
  closeHref: string;
  onLook: () => void;
}) {
  const router = useRouter();
  const title = useRef<HTMLHeadingElement>(null);
  const { moment } = end;
  const ready = moment.status === 'ready' ? moment : null;
  const found = end.milestone ?? ready?.milestone ?? null;
  const milestone = found && !end.isMiss && !end.ignore?.includes(found.kind) ? found : null;
  const t = useCountUp(!!ready);

  useEffect(() => title.current?.focus({ preventScroll: true }), []);

  // Another go reads XP as it starts, so it waits for this run's save or the next end screen counts it twice.
  const saving = end.status === 'saving';
  const act = (a: EndAction) => {
    if (a.onClick) {
      if (!saving) a.onClick();
    } else if (a.reload) window.location.href = a.href!;
    else router.push(a.href!);
  };
  usePrimaryKey(() => act(end.primary));

  const stats = [...end.stats, ...(bestRun !== undefined ? [{ value: String(bestRun), label: 'best run' }] : [])];
  const status =
    end.status === 'saving'
      ? 'Saving…'
      : end.status === 'queued'
        ? QUEUED_NOTE
        : end.status === 'rejected'
          ? 'This run can’t be saved: the course changed since you opened this page.'
          : null;

  return (
    <section className={`moment${milestone ? ' moment--milestone' : ''}`} aria-labelledby="moment-title">
      {milestone && milestone.kind !== 'level' ? <Burst big /> : null}
      <div className="moment__bar">
        <Link href={closeHref} className="icon-btn moment__close" aria-label="Leave this session">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </Link>
        <button type="button" className="moment__look" onClick={onLook}>
          <Board size={18} /> Look back
        </button>
      </div>

      <div className="moment__hero">
        {end.isMiss ? null : (
          <span className={`moment__badge${milestone ? ' moment__badge--gold' : ''}`} aria-hidden="true">
            <MilestoneIcon m={milestone} />
          </span>
        )}
        <span className="moment__eyebrow">{end.eyebrow}</span>
        <h2 id="moment-title" className="moment__title" ref={title} tabIndex={-1}>
          {end.title}
        </h2>
        {milestone?.kind === 'crown' ? (
          <CrownMilestone m={milestone} crowned={ready?.crowned ?? null} />
        ) : milestone ? (
          <span className="moment__milestone">{milestoneWords(milestone)}</span>
        ) : null}
        {end.note ? <p className="moment__note">{end.note}</p> : null}
      </div>

      <dl className="moment__stats">
        {moment.status !== 'none' ? (
          <div className="moment__stat moment__stat--xp">
            <dt>XP</dt>
            <dd>{ready ? `+${Math.round(ready.gained * t)}` : '…'}</dd>
          </div>
        ) : null}
        {stats.map((s) => (
          <div key={s.label} className="moment__stat">
            <dt>{s.label}</dt>
            <dd>{s.value}</dd>
          </div>
        ))}
      </dl>

      {ready ? (
        <div className="moment__level">
          <div className="moment__level-text">
            <b>
              Level {ready.level.level} · {ready.level.name}
            </b>
            <span>
              {Math.round(ready.level.span * (ready.from + (ready.to - ready.from) * t))} of {ready.level.span} XP
            </span>
          </div>
          <div
            className="moment__level-bar"
            role="progressbar"
            aria-label={`Level ${ready.level.level}`}
            aria-valuemin={0}
            aria-valuemax={ready.level.span}
            aria-valuenow={ready.level.into}
          >
            <span style={{ width: `${(ready.from + (ready.to - ready.from) * t) * 100}%` }} />
          </div>
        </div>
      ) : null}

      <NewsDock />

      {status ? (
        <p className="moment__status" role="status">
          {status}
        </p>
      ) : null}

      {end.detail}

      <HopCheer
        result={end.isMiss ? 'mixed' : end.cheer}
        crown={milestone?.kind === 'crown' ? milestone.level : undefined}
        facts={[...(end.facts ?? []), ...milestoneFacts(milestone, ready?.crowned ?? null), ...(bestRun ? [{ kind: 'run' as const, moves: bestRun }] : [])]}
      />

      <div className="moment__actions">
        <Action action={end.primary} className="btn btn--gold moment__primary" act={act} waiting={saving} />
        {end.secondary ? <Action action={end.secondary} className="moment__secondary" act={act} waiting={saving} /> : null}
      </div>
    </section>
  );
}

function Action({
  action,
  className,
  act,
  waiting,
}: {
  action: EndAction;
  className: string;
  act: (a: EndAction) => void;
  waiting: boolean;
}) {
  if (action.onClick) {
    return (
      <button type="button" className={className} onClick={() => act(action)} disabled={waiting}>
        {action.label}
      </button>
    );
  }
  if (action.reload) {
    return (
      <a className={className} href={action.href}>
        {action.label}
      </a>
    );
  }
  return (
    <Link className={className} href={action.href!}>
      {action.label}
    </Link>
  );
}

/** One row of what comes back, or of what's worth another look. */
export function MomentList({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="moment__list">
      <h3>{title}</h3>
      <ul>{children}</ul>
    </div>
  );
}
