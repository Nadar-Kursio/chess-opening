'use client';

import Link from 'next/link';
import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import Feedback from '@/components/feedback/Feedback';
import Burst from '@/components/fun/Burst';
import Hop from '@/components/mascot/Hop';
import HopCheer from '@/components/mascot/HopCheer';
import { useHopStore } from '@/components/mascot/store';
import { Speaker, SpeakerOff } from '@/components/ui/icons';
import type { Grade } from '@/lib/engineView';
import { evolutionFor, sessionHopState } from '@/lib/mascots';
import { ComboMeter, isMilestone, type ComboCount } from './Combo';
import { Moment, type Ending } from './Moment';
import '@/app/session-feel.css';

/* The session screen every mode shares: a top bar with the way out and the progress, the board,
   the coach's running commentary beside it, and a footer that turns green or red with the
   verdict — the shape learners already know from Chessly and Duolingo. */

export type Tone = 'idle' | 'good' | 'bad' | 'info' | 'done';

export interface Msg {
  id: number;
  kind: 'intro' | 'theirs' | 'yours' | 'oops' | 'hint' | 'info' | 'done';
  title?: string;
  /** Authored course prose: compiled from the repo, already HTML-escaped by the author. */
  html?: string | null;
  text?: string;
  /** The narration clip that reads this message aloud, by utterance key. */
  clip?: string;
  /** A short tag beside the title, e.g. when Recall will ask this move again. */
  badge?: string;
  /** Somewhere to go from here; it opens in a new tab, so the session keeps its place. */
  link?: { href: string; label: string };
  /** The grade of the move this message is about. It only tints the bubble: the footer names it. */
  grade?: Grade;
}

/** What the coach panel needs from useNarration to show and control the voice. */
export interface Voice {
  on: boolean;
  speaking: string | null;
  blocked: boolean;
  toggle: () => void;
  replay: (clip: string) => void;
  resume: () => void;
}

/** A run that hands on instead of ending: one line and one button where the end screen would be. */
export interface Handoff {
  title: string;
  text: string;
  label: string;
  onGo: () => void;
  /** One item of a longer run, whose own end screen says how each went: the board keeps its room. */
  isLight?: boolean;
  /** Goes on by itself after a beat; the button only goes sooner. */
  isAutoAdvance?: boolean;
}

/** What the session is doing, for Hop beside the coach's words. */
interface HopFeel {
  tone: Tone;
  grade?: Grade | null;
  run: number;
}

const HopFeelContext = createContext<HopFeel>({ tone: 'info', run: 0 });

/** How long a handoff that goes on by itself stays: long enough to read its title. Its button's fill runs as long. */
const HANDOFF_BEAT_MS = 1400;

export function HandoffFoot({ handoff }: { handoff: Handoff }) {
  usePrimaryKey(handoff.onGo);
  const go = useRef(handoff.onGo);
  useEffect(() => {
    go.current = handoff.onGo;
  });
  useEffect(() => {
    if (!handoff.isAutoAdvance) return;
    const t = setTimeout(() => go.current(), HANDOFF_BEAT_MS);
    return () => clearTimeout(t);
  }, [handoff.isAutoAdvance]);
  return (
    <>
      <div className="foot__text">
        <strong>{handoff.title}</strong>
        <span>{handoff.text}</span>
      </div>
      <button
        type="button"
        className={`btn btn--primary${handoff.isAutoAdvance ? ' handoff__go--beat' : ''}`}
        style={handoff.isAutoAdvance ? ({ '--handoff-beat': `${HANDOFF_BEAT_MS}ms` } as CSSProperties) : undefined}
        onClick={handoff.onGo}
      >
        {handoff.label}
      </button>
    </>
  );
}

export function SessionFrame({
  closeHref,
  title,
  keepTitle = false,
  reading = false,
  progress,
  counter,
  combo,
  board,
  side,
  footer,
  tone,
  grade,
  cheer,
  end,
  celebrate,
  onFlip,
}: {
  onFlip: () => void;
  closeHref: string;
  title: string;
  /** The title names where the learner is in a longer session, so a phone shows it too. */
  keepTitle?: boolean;
  /** The run is over and hands on: on a phone the board makes room for the coach's last word. */
  reading?: boolean;
  progress: number;
  counter?: string;
  /** A graded session's run of first-try moves: `now` in the header, `best` for the end screen. */
  combo?: ComboCount;
  board: ReactNode;
  side: ReactNode;
  footer: ReactNode;
  tone: Tone;
  /** How the move just tried was graded, while the footer is about it. */
  grade?: Grade | null;
  /** How Hop takes the session, once it's over, when it has no end screen. */
  cheer?: 'good' | 'mixed';
  /** The session is over: its end screen takes the side panel, or the whole screen on a phone. */
  end?: Ending;
  /** Confetti for a milestone a session without an end screen reaches. */
  celebrate?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'f' || e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement | null)?.tagName === 'INPUT') return;
      onFlip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onFlip]);
  // Each new verdict slides the footer in again: on a phone it is the sheet that answers the move.
  const [beat, setBeat] = useState({ tone, grade, n: 0 });
  if (beat.tone !== tone || beat.grade !== grade) setBeat({ tone, grade, n: beat.n + 1 });
  // The end screen can be put aside to look back at the board and the coach's last words.
  const [looking, setLooking] = useState(false);
  const ended = !!end && !looking;
  return (
    <HopFeelContext value={{ tone, grade, run: combo?.now ?? 0 }}>
    <div
      className={`session session--${tone}${end || cheer || tone === 'done' ? ' session--over' : ''}${ended ? ' session--ended' : ''}${end && looking ? ' session--looking' : ''}${reading ? ' session--reading' : ''}`}
    >
      <header className="session__top">
        <Link href={closeHref} className="icon-btn" aria-label="Leave this session">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </Link>
        <div className={`session__title${keepTitle ? ' session__title--kept' : ''}`}>{title}</div>
        <div
          className="bar bar--session"
          role="progressbar"
          aria-label="Session progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
        >
          <span style={{ width: `${Math.max(2, progress * 100)}%` }} />
        </div>
        {combo ? <ComboMeter now={combo.now} /> : null}
        {counter ? <span className="session__counter">{counter}</span> : null}
        <Feedback place="session" />
        <button type="button" className="icon-btn" onClick={onFlip} aria-label="Flip the board" title="Flip the board (F)">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M7 4v14M7 18l-3-3M7 18l3-3M17 20V6M17 6l-3 3M17 6l3 3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </header>
      <main className="session__body">
        <div className="session__board">{board}</div>
        <aside className="session__side">
          {ended ? <Moment end={end} bestRun={combo?.best} closeHref={closeHref} onLook={() => setLooking(true)} /> : side}
        </aside>
      </main>
      {celebrate ? <Burst /> : null}
      {ended ? null : (
        <footer className={`session__foot session__foot--${tone}`} data-grade={grade ?? undefined} aria-live="polite">
          {cheer && !end ? <HopCheer result={cheer} /> : null}
          <div key={beat.n} className="session__foot-inner">
            {end ? (
              <>
                <div className="foot__text">
                  <strong>{end.title}</strong>
                  <span>{end.eyebrow}</span>
                </div>
                <button type="button" className="btn btn--primary" onClick={() => setLooking(false)}>
                  See results
                </button>
              </>
            ) : (
              footer
            )}
          </div>
        </footer>
      )}
    </div>
    </HopFeelContext>
  );
}

/** The coach's messages: the newest one large beside Hop, the earlier ones small
    above it. Learn's prompt for the coming move, when there is one, is the newest. */
export function Coach({
  msgs,
  voice,
  prompt,
}: {
  msgs: Msg[];
  voice?: Voice;
  prompt?: Omit<Msg, 'id'> | null;
}) {
  const feed = useRef<HTMLDivElement>(null);
  const shown = useRef(0);
  const count = msgs.length + (prompt ? 1 : 0);
  const now = prompt ?? msgs.at(-1);
  const past = prompt ? msgs : msgs.slice(0, -1);
  // Only ever scrolls the feed, never the page, and to the start of what's new: a long note is read
  // from its first line. Several messages at once are read in order, from the first of them, except
  // at the start: there what to do now matters most, and the intro above it is a scroll away.
  useEffect(() => {
    const box = feed.current;
    if (!box) return;
    const opening = shown.current === 0;
    const target = !opening && count - shown.current > 1 ? box.children[shown.current] : box.lastElementChild;
    shown.current = count;
    if (!target) return;
    const rect = target.getBoundingClientRect();
    const top = box.scrollTop + rect.top - box.getBoundingClientRect().top;
    if (opening) box.scrollTo({ top: Math.max(0, Math.min(top, top + rect.height - box.clientHeight)) });
    else box.scrollTo({ top, behavior: 'smooth' });
  }, [count, prompt?.clip]);
  return (
    <section className="coach" aria-label="Coach">
      <div className="coach__feed" ref={feed}>
        {past.map((m) => (
          <Message key={m.id} msg={m} voice={voice} past />
        ))}
        {now ? (
          <div className="coach__now">
            <CoachFace speaking={!!voice?.speaking} />
            <Message msg={now} kind={prompt ? 'prompt' : now.kind} voice={voice} />
          </div>
        ) : null}
      </div>
    </section>
  );
}

function Message({ msg, kind, voice, past }: { msg: Omit<Msg, 'id'>; kind?: string; voice?: Voice; past?: boolean }) {
  return (
    <Bubble kind={kind ?? msg.kind} title={msg.title} badge={msg.badge} clip={msg.clip} voice={voice} past={past} grade={msg.grade}>
      {msg.html ? <div className="bubble__text" dangerouslySetInnerHTML={{ __html: msg.html }} /> : null}
      {msg.text ? <p className="bubble__text">{msg.text}</p> : null}
      {msg.link ? (
        <a className="bubble__link" href={msg.link.href} target="_blank" rel="noopener" title="Opens in a new tab">
          {msg.link.label}
        </a>
      ) : null}
    </Bubble>
  );
}

/** A coach message. One that has a recording gets a button to hear it, and lights while it plays. */
function Bubble({
  kind,
  title,
  badge,
  clip,
  voice,
  past,
  grade,
  children,
}: {
  kind: string;
  title?: string;
  badge?: string;
  clip?: string;
  voice?: Voice;
  /** Said before the current message: shown smaller. */
  past?: boolean;
  grade?: Grade;
  children?: ReactNode;
}) {
  const playing = !!clip && voice?.speaking === clip;
  return (
    <div
      className={`bubble bubble--${kind}${past ? ' bubble--past' : ' bubble--now'}${playing ? ' bubble--speaking' : ''}`}
      data-grade={grade}
    >
      {clip && voice ? (
        <button
          type="button"
          className="bubble__play"
          onClick={() => voice.replay(clip)}
          aria-label={playing ? 'The coach is reading this' : 'Hear this again'}
          title={playing ? 'Reading…' : 'Hear this again'}
        >
          {playing ? <Wave /> : <Speaker size={16} />}
        </button>
      ) : null}
      {title ? (
        <div className="bubble__title">
          {title}
          {badge ? <span className="bubble__badge">{badge}</span> : null}
        </div>
      ) : null}
      {children}
    </div>
  );
}

function Wave() {
  return (
    <span className="wave" aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

/** Hop beside the coach's words, catching fire as the run of first tries grows, once the level says which gear he wears. The tile pulses while the recorded coach speaks. */
function CoachFace({ speaking }: { speaking: boolean }) {
  const hop = useHopStore();
  const feel = useContext(HopFeelContext);
  const state = sessionHopState(feel);
  return (
    <span className={`coach__face${speaking ? ' coach__face--speaking' : ''}`} aria-hidden="true">
      {hop ? (
        <Hop
          stage={evolutionFor(hop.level).stage}
          outfit={hop.outfit}
          state={state}
          heat={feel.run}
          size="sm"
          live
          className={state === 'found' && isMilestone(feel.run) ? 'hop--big' : undefined}
        />
      ) : null}
    </span>
  );
}

/** The recorded coach's controls: what it is doing, and a button to mute it. */
export function CoachVoice({ voice }: { voice: Voice }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'm' || e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement | null)?.tagName === 'INPUT') return;
      voice.toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [voice]);
  return (
    <div className="coach__who">
      <span className="coach__name">Coach</span>
      {voice.speaking ? (
        <span className="coach__status" role="status">
          <Wave /> Speaking
        </span>
      ) : null}
      {voice.blocked ? (
        <button type="button" className="btn btn--secondary btn--sm coach__resume" onClick={voice.resume}>
          <Speaker size={16} /> Tap to hear the coach
        </button>
      ) : null}
      <button
        type="button"
        className={`icon-btn coach__mute${voice.on ? '' : ' coach__mute--off'}`}
        onClick={voice.toggle}
        aria-pressed={!voice.on}
        aria-label={voice.on ? 'Mute the coach' : 'Unmute the coach'}
        title={voice.on ? 'Mute the coach (M)' : 'Unmute the coach (M)'}
      >
        {voice.on ? <Speaker /> : <SpeakerOff />}
      </button>
    </div>
  );
}

/** Enter/Space presses the footer's main button, so a session runs from the keyboard. */
export function usePrimaryKey(action: (() => void) | null) {
  const ref = useRef(action);
  useEffect(() => {
    ref.current = action;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || !ref.current) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'BUTTON' || tag === 'A' || tag === 'INPUT') return;
      e.preventDefault();
      ref.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

export function useMessages() {
  const next = useRef(1);
  return (m: Omit<Msg, 'id'>): Msg => ({ ...m, id: next.current++ });
}
