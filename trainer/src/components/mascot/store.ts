'use client';

import { useSyncExternalStore } from 'react';
import { BARE, type Outfit } from '@/lib/wardrobe';

/* The learner's level and Hop's outfit for client components anywhere on the page (the header's
   Hop, end screens, the level-up card), set by HopSeed from what the layout read on the server and
   moved on by the level-up card, so Hop wears his new gear before the page reloads. */

export interface HopStore {
  level: number;
  outfit: Outfit;
  /** A level-up card is on screen, so nothing else lets Hop speak. */
  levelCard: boolean;
}

let state: HopStore | null = null;
const listeners = new Set<() => void>();

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useHopStore() {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => null,
  );
}

export function updateHop(next: Partial<HopStore>) {
  state = { level: 1, outfit: BARE, levelCard: false, ...state, ...next };
  for (const fn of listeners) fn();
}
