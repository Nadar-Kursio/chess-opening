import { recallOdds, type CardState } from './memory.ts';
import { isCard, type Due } from './recall.ts';
import type { Opening } from './types.ts';

/* Which due cards today's Recall round can ask. Every count of what is due (the badge, Home, the
   Recall page, the course page, a course's or a chapter's round) is this list or a filter of it.
   Server only in practice, and kept apart from recall.ts so the client's Recall code doesn't
   carry the scheduler. Pure, so tests/recall.test.ts pins it. */

/** A card as the deck stores it, as much as choosing today's round needs. */
export interface DeckCard extends CardState {
  opening_id: string;
  position_key: string;
  last_day: string | null;
}

interface RoundAt {
  before: Date;
  today: string;
  now: Date;
  opening: (id: string) => Opening | null;
  paused?: ReadonlySet<string>;
}

/**
 * The cards a Recall round can ask before `before`, most urgent first: reviews by how likely they
 * are to be forgotten by `now`, then cards never yet answered, in the order they were learned. Only
 * what an answer can clear: a position its course (`opening`, null once it is gone) still asks;
 * each position once, as a position two courses share is one question; and no position graded on
 * the learner's `today` in any course, which a game's missed move or the other course's copy can
 * make due again but no answer moves until tomorrow. A course in `paused` is out of daily practice:
 * its cards wait, and a position it shares is asked through another course's copy if that is due.
 */
export function roundCards(cards: DeckCard[], { before, today, now, opening, paused = new Set() }: RoundAt): Due[] {
  const gradedToday = new Set(cards.filter((c) => c.last_day === today).map((c) => c.position_key));
  const rows = cards.filter((c) => {
    const op = c.due < before && !gradedToday.has(c.position_key) && !paused.has(c.opening_id) ? opening(c.opening_id) : null;
    return !!op && isCard(op, c.position_key);
  });
  const odds = new Map(rows.map((c) => [c, recallOdds(c, now)]));
  const seen = new Set<string>();
  return rows
    .sort((a, b) => {
      if ((a.reps === 0) !== (b.reps === 0)) return a.reps === 0 ? 1 : -1;
      return a.reps === 0 ? a.due.getTime() - b.due.getTime() : odds.get(a)! - odds.get(b)!;
    })
    .filter((c) => (seen.has(c.position_key) ? false : (seen.add(c.position_key), true)))
    .map((c) => ({ openingId: c.opening_id, key: c.position_key }));
}

/**
 * What the paused courses would add to today's round: their due positions that no course still in
 * daily practice asks, most urgent first. It is what a paused course's page counts as waiting, and
 * what a round of that course alone asks.
 */
export function heldCards(cards: DeckCard[], { paused = new Set(), ...at }: RoundAt): Due[] {
  const asked = new Set(roundCards(cards, { ...at, paused }).map((d) => d.key));
  return roundCards(cards, { ...at, opening: (id) => (paused.has(id) ? at.opening(id) : null) }).filter((d) => !asked.has(d.key));
}

/** How many of `due` each course holds. */
export function dueByCourse(due: Due[]) {
  const out = new Map<string, number>();
  for (const d of due) out.set(d.openingId, (out.get(d.openingId) ?? 0) + 1);
  return out;
}
