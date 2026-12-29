import { recallOdds, type CardState } from './memory.ts';
import { isCard, lineCards, type Due } from './recall.ts';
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
  /** A course's card that its lessons out of Recall hold back (lessonsOut). */
  isLessonOut?: (openingId: string, key: string) => boolean;
}

/** Whether a learner has learned a lesson (a chapter or a sideline) of a course. */
type Learned = (openingId: string, slug: string) => boolean;

/** Every lesson of a course that can put cards in the deck: its chapters, then its sidelines. */
const lessonSlugs = (op: Opening) => [...op.lines.map((l) => l.slug), ...(op.sidelines?.items ?? []).flatMap((s) => (s.line ? [s.slug] : []))];

/**
 * The cards the learner's lesson switches take out of daily Recall: a card is out when every
 * learned lesson of its course that teaches it (whose Learn put it in the deck, lineCards) is in
 * `paused`. A card no learned lesson teaches (a deviation met in a Drill) is never out this way, and
 * a position another course asks is still asked through that course.
 */
export function lessonsOut(opening: (id: string) => Opening | null, learned: Learned, paused: ReadonlyMap<string, ReadonlySet<string>>) {
  const out = new Map<string, Set<string>>();
  for (const [id, slugs] of paused) {
    const op = opening(id);
    if (!op) continue;
    const lessons = lessonSlugs(op).filter((slug) => learned(id, slug));
    const kept = new Set(lessons.filter((slug) => !slugs.has(slug)).flatMap((slug) => lineCards(op, slug)));
    out.set(id, new Set(lessons.filter((slug) => slugs.has(slug)).flatMap((slug) => lineCards(op, slug).filter((key) => !kept.has(key)))));
  }
  return (openingId: string, key: string) => out.get(openingId)?.has(key) ?? false;
}

/**
 * The cards a Recall round can ask before `before`, most urgent first: reviews by how likely they
 * are to be forgotten by `now`, then cards never yet answered, in the order they were learned. Only
 * what an answer can clear: a position its course (`opening`, null once it is gone) still asks;
 * each position once, as a position two courses share is one question; and no position graded on
 * the learner's `today` in any course, which a game's missed move or the other course's copy can
 * make due again but no answer moves until tomorrow. A course in `paused` is out of daily practice:
 * its cards wait, and a position it shares is asked through another course's copy if that is due.
 * So do the cards its lessons out of Recall hold back (`isLessonOut`).
 */
export function roundCards(cards: DeckCard[], { before, today, now, opening, paused = new Set(), isLessonOut = () => false }: RoundAt): Due[] {
  const gradedToday = new Set(cards.filter((c) => c.last_day === today).map((c) => c.position_key));
  const rows = cards.filter((c) => {
    const isDaily = !paused.has(c.opening_id) && !isLessonOut(c.opening_id, c.position_key);
    const op = c.due < before && !gradedToday.has(c.position_key) && isDaily ? opening(c.opening_id) : null;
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
 * What the paused courses and the lessons out of Recall would add to today's round: their due
 * positions that nothing still in daily practice asks, most urgent first. It is what a paused
 * course's page counts as waiting, and what a round of that course, chapter or sideline alone asks.
 */
export function heldCards(cards: DeckCard[], { paused, isLessonOut, ...at }: RoundAt): Due[] {
  const asked = new Set(roundCards(cards, { ...at, paused, isLessonOut }).map((d) => d.key));
  return roundCards(cards, at).filter((d) => !asked.has(d.key));
}

/**
 * The cards a round of `limit` asks when more are due: those a learned chapter teaches first, then
 * the places left go to cards only a sideline or a deviation teaches, each group in `due`'s order
 * (most urgent first). What it picks stays in `due`'s order, so the round still opens on the
 * likeliest to be forgotten. The rest stays due for the next round.
 */
export function chaptersFirst(due: Due[], limit: number, opening: (id: string) => Opening, learned: Learned): Due[] {
  if (due.length <= limit) return due;
  const taught = new Map<string, Set<string>>();
  const isChapterCard = (d: Due) => {
    let keys = taught.get(d.openingId);
    if (!keys) {
      const op = opening(d.openingId);
      taught.set(d.openingId, (keys = new Set(op.lines.filter((l) => learned(op.id, l.slug)).flatMap((l) => lineCards(op, l.slug)))));
    }
    return keys.has(d.key);
  };
  const picked = new Set([...due.filter(isChapterCard), ...due.filter((d) => !isChapterCard(d))].slice(0, limit));
  return due.filter((d) => picked.has(d));
}

/** How many of `due` each course holds. */
export function dueByCourse(due: Due[]) {
  const out = new Map<string, number>();
  for (const d of due) out.set(d.openingId, (out.get(d.openingId) ?? 0) + 1);
  return out;
}
