'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { claimNews } from '@/app/fun-actions';
import type { News } from '@/lib/fun';
import { savedSessions, subscribeOutbox } from '@/lib/outbox';
import MascotLevelUp, { ShareLevel } from '@/components/mascot/MascotLevelUp';
import { updateMascot, useMascot } from '@/components/mascot/store';
import Badge from './Badge';
import Burst from './Burst';
import '@/app/fun.css';

/* Asks the server what's new (badges, quests, a level) on every page and after every saved
   session, and shows each once: a card of its own for a new level, and for the rest a toast, or a
   row on a session's end screen when one is up. News waits while a session is being played. Once
   something has been on screen it is gone when it leaves: a toast cut short by the next session, or
   an end screen put aside to look back, doesn't bring it round again. `refresh` re-renders the page
   behind it, so the header's level catches up. */

const TOAST_MS = 4500;
const SEEN_MS = 1500;
const ASK_DELAY_MS = 300;
const HOLD_CHECK_MS = 400;

type Shown = News & { id: number };

/* Claimed news not yet shown. It lives outside the component because the session layout and the
   app header each mount their own copy: news held back during a session must survive leaving it. */
let unseen: Shown[] = [];
let nextId = 1;
const seen = new Set<number>();

let dock: HTMLElement | null = null;
const dockWatchers = new Set<() => void>();
function setDock(el: HTMLElement | null) {
  dock = el;
  for (const w of dockWatchers) w();
}
function subscribeDock(w: () => void) {
  dockWatchers.add(w);
  return () => dockWatchers.delete(w);
}

/** Where an end screen shows the news its session earned, in its own flow instead of over it. */
export function NewsDock() {
  return <div className="news-dock" ref={setDock} role="status" />;
}

export default function FunNews({ refresh = false }: { refresh?: boolean }) {
  const path = usePathname();
  const router = useRouter();
  const saved = useSyncExternalStore(subscribeOutbox, savedSessions, () => 0);
  const [items, setItems] = useState<Shown[]>(() => unseen.filter((i) => !seen.has(i.id)));
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    unseen = items;
  }, [items]);

  useEffect(() => {
    // Once asked, the answer is kept even if the page moves on: the server won't hand it out again.
    const t = setTimeout(() => {
      claimNews()
        .then((news) => {
          if (!news.length) return;
          // Clearing all three quests says the last one is done too.
          const fresh = news.some((n) => n.kind === 'quests') ? news.filter((n) => n.kind !== 'quest') : news;
          const claimed = fresh.map((n) => ({ ...n, id: nextId++ }));
          if (!mounted.current) {
            unseen = [...unseen, ...claimed];
            return;
          }
          setItems((list) => [...list, ...claimed]);
          if (refresh) router.refresh();
        })
        .catch(() => {});
    }, ASK_DELAY_MS);
    return () => clearTimeout(t);
  }, [path, saved, refresh, router]);

  const held = useHeld(items.length > 0);
  const docked = useSyncExternalStore(subscribeDock, () => dock, () => null);
  const place = held ? null : (docked ?? 'float');
  const [lastPlace, setLastPlace] = useState(place);
  if (place !== lastPlace) {
    setLastPlace(place);
    setItems((list) => list.filter((i) => !seen.has(i.id)));
  }

  const dismiss = (id: number) => setItems((list) => list.filter((i) => i.id !== id));
  const level = held ? undefined : items.find((i) => i.kind === 'level');
  const rest = held ? [] : items.filter((i) => i.kind !== 'level');
  // A toast waits while the level card is up, so a session's end never stacks two things over it.
  const toast = docked || level ? undefined : rest[0];

  return (
    <>
      {level && level.kind === 'level'
        ? // On the body: inside the header, its backdrop blur would confine a fixed overlay to the header.
          createPortal(<LevelUp key={level.id} item={level} onClose={() => dismiss(level.id)} />, document.body)
        : null}
      {docked && rest.length
        ? createPortal(
            rest.map((item) => <Docked key={item.id} item={item} />),
            docked,
          )
        : null}
      <div className="toasts" role="status">
        {toast ? <Toast key={toast.id} item={toast} onClose={() => dismiss(toast.id)} /> : null}
      </div>
    </>
  );
}

/** A session still being played (the misses-first round runs after the save lands): news waits for its end. */
const playing = () => !!document.querySelector('.session:not(.session--over)');

/** Read as the page renders, so news claimed mid-session never shows for a moment first. */
function useHeld(waiting: boolean) {
  const subscribe = useCallback(
    (changed: () => void) => {
      if (!waiting) return () => {};
      const t = setInterval(changed, HOLD_CHECK_MS);
      return () => clearInterval(t);
    },
    [waiting],
  );
  return useSyncExternalStore(subscribe, () => waiting && playing(), () => false);
}

/** Counts as seen once it has been up long enough to read: an end screen left at once brings it back as a toast. */
function useSeen(id: number) {
  useEffect(() => {
    const t = setTimeout(() => seen.add(id), SEEN_MS);
    return () => clearTimeout(t);
  }, [id]);
}

function useAutoClose(onClose: () => void, ms: number) {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const t = setTimeout(() => close.current(), ms);
    return () => clearTimeout(t);
  }, [ms]);
}

function NewsBody({ item }: { item: Shown }) {
  return item.kind === 'badge' ? (
    <>
      <Badge emblem={item.emblem} tier={item.tier} size="sm" />
      <span className="toast__text">
        <span className="toast__eyebrow">New {item.tier} badge</span>
        <b>{item.name}</b>
        <span>{item.label}</span>
      </span>
    </>
  ) : item.kind === 'quest' ? (
    <>
      <span className="toast__icon toast__icon--quest" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="22" height="22">
          <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="toast__text">
        <span className="toast__eyebrow">Quest done</span>
        <b>{item.title}</b>
      </span>
    </>
  ) : item.kind === 'quests' ? (
    <>
      <span className="toast__icon toast__icon--gold" aria-hidden="true">
        3/3
      </span>
      <span className="toast__text">
        <span className="toast__eyebrow">All quests cleared</span>
        <b>Bonus XP earned</b>
        <span>New quests tomorrow.</span>
      </span>
    </>
  ) : item.kind === 'welcome' ? (
    <>
      <span className="toast__icon toast__icon--level" aria-hidden="true">
        {item.level}
      </span>
      <span className="toast__text">
        <span className="toast__eyebrow">Levels and badges are here</span>
        <b>
          You start at level {item.level}, {item.name}
        </b>
        <span>
          {item.badges
            ? `Your practice so far has already earned ${item.badges} badge${item.badges === 1 ? '' : 's'}.`
            : 'Every move you find earns XP.'}
        </span>
      </span>
    </>
  ) : null;
}

/** News on an end screen: a row in its flow that stays while the screen does. */
function Docked({ item }: { item: Shown }) {
  useSeen(item.id);
  return (
    <Link href="/achievements" className={`news-dock__item news-dock__item--${item.kind}`}>
      {item.kind === 'quests' ? <Burst /> : null}
      <NewsBody item={item} />
    </Link>
  );
}

function Toast({ item, onClose }: { item: Shown; onClose: () => void }) {
  useSeen(item.id);
  useAutoClose(onClose, TOAST_MS);
  return (
    <div className={`toast toast--${item.kind}`}>
      {item.kind === 'quests' ? <Burst /> : null}
      <Link href="/achievements" className="toast__body" onClick={onClose}>
        <NewsBody item={item} />
      </Link>
      <button type="button" className="toast__close" onClick={onClose} aria-label="Dismiss">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}

/** A modal of its own: it takes focus and gives it back, Escape closes it, and it stays until the learner closes it. */
function LevelUp({ item, onClose }: { item: Extract<Shown, { kind: 'level' }>; onClose: () => void }) {
  const mascot = useMascot();
  const dialog = useRef<HTMLDialogElement>(null);
  const nice = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    updateMascot({ levelCard: true, level: item.level });
    return () => updateMascot({ levelCard: false });
  }, [item.level]);
  useEffect(() => {
    const el = dialog.current!;
    const back = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    el.showModal();
    nice.current?.focus();
    // The session's keys (Enter for its main button, F to flip) listen on the window: none reach it behind the card.
    const stop = (e: KeyboardEvent) => e.stopPropagation();
    window.addEventListener('keydown', stop, true);
    return () => {
      window.removeEventListener('keydown', stop, true);
      el.close();
      if (back?.isConnected) back.focus({ preventScroll: true });
    };
  }, []);
  // Escape closes the dialog by itself; the list still has to drop it.
  const closed = () => {
    if (!dialog.current?.open) onClose();
  };
  return (
    <dialog ref={dialog} className="level-up" aria-modal="true" aria-labelledby="level-up-title" onClose={closed}>
      <Burst big />
      <div className="level-up__card">
        {mascot?.id ? (
          <MascotLevelUp id={mascot.id} level={item.level} from={item.from} name={item.name} />
        ) : (
          <>
            <span className="level-up__ring" aria-hidden="true">
              {item.level}
            </span>
            <span className="toast__eyebrow">Level up</span>
            <h2 id="level-up-title">
              Level {item.level}: {item.name}
            </h2>
            <p className="muted">Keep finding moves to reach the next one.</p>
          </>
        )}
        <div className="level-up__actions">
          {mascot?.id ? (
            <ShareLevel />
          ) : (
            <Link href="/achievements" className="btn btn--secondary" onClick={onClose}>
              See badges
            </Link>
          )}
          <button ref={nice} type="button" className="btn btn--primary" onClick={onClose}>
            Nice
          </button>
        </div>
      </div>
    </dialog>
  );
}
